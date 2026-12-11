"""Modular custom voice cloning and TTS synthesis service (Cartesia default)."""

import os
from pathlib import Path

import requests
from flask import current_app

from app.extensions import db
from app.models.chat import utc_now
from app.models.user import User, normalize_language
from app.models.voice import CustomVoice
from app.services.chat_service import VoiceValidationError, read_and_validate_audio_upload

CARTESIA_API_BASE = "https://api.cartesia.ai"

CARTESIA_LANGUAGE_CODES = {
    "English": "en",
    "Tamil": "ta",
    "Hindi": "hi",
    "Chinese": "zh",
    "Korean": "ko",
    "Japanese": "ja",
    "Spanish": "es",
    "French": "fr",
    "German": "de",
    "Arabic": "ar",
    "Portuguese": "pt",
    "Italian": "it",
    "Russian": "ru",
    "Indonesian": "id",
    "Malay": "ms",
    "Telugu": "te",
    "Malayalam": "ml",
    "Bengali": "bn",
}

PREVIEW_SAMPLES_BY_LANGUAGE = {
    "English": "Hello! This is a preview of your custom AI Circle voice.",
    "Tamil": "வணக்கம்! இது உங்கள் AI Circle தனிப்பயன் குரல் முன்னோட்டம்.",
    "Hindi": "नमस्ते! यह आपकी AI Circle कस्टम आवाज़ का प्रीव्यू है।",
    "Chinese": "你好！这是你在 AI Circle 的自定义语音预览。",
    "Korean": "안녕하세요! AI Circle 사용자 지정 음성 미리듣기입니다.",
    "Japanese": "こんにちは！AI Circleのカスタム音声プレビューです。",
    "Spanish": "¡Hola! Esta es una vista previa de tu voz personalizada en AI Circle.",
    "French": "Bonjour ! Voici un aperçu de votre voix personnalisée sur AI Circle.",
    "German": "Hallo! Dies ist eine Vorschau deiner benutzerdefinierten AI Circle Stimme.",
    "Arabic": "مرحبًا! هذه معاينة لصوتك المخصص في AI Circle.",
    "Portuguese": "Olá! Esta é uma prévia da sua voz personalizada no AI Circle.",
    "Italian": "Ciao! Questa è un'anteprima della tua voce personalizzata su AI Circle.",
    "Russian": "Привет! Это предпросмотр вашего пользовательского голоса AI Circle.",
    "Indonesian": "Halo! Ini adalah pratinjau suara kustom AI Circle Anda.",
    "Malay": "Hai! Ini ialah pratonton suara tersuai AI Circle anda.",
    "Telugu": "నమస్కారం! ఇది మీ AI Circle కస్టమ్ వాయిస్ ప్రివ్యూ.",
    "Malayalam": "നമസ്കారం! ഇത് നിങ്ങളുടെ AI Circle കസ്റ്റം ശബ്ദ പ്രിവ్యూ ആണ്.",
    "Bengali": "নমস্কার! এটি আপনার AI Circle কাস্টম ভয়েসের প্রিভিউ।",
}


class VoiceCloningConfigError(RuntimeError):
    """Raised when voice cloning credentials or provider settings are missing."""

    def __init__(self, message: str):
        super().__init__(message)
        self.status_code = 503


class VoiceCloningServiceError(RuntimeError):
    """Raised when an external voice cloning or TTS synthesis call fails."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _sanitize_secret(text: str, secret: str) -> str:
    """Ensure API credentials never leak into error responses or logs."""
    if secret and secret in text:
        return text.replace(secret, "[REDACTED]")
    return text


def get_active_cloning_provider_name() -> str:
    """Return configured voice cloning provider slug (defaults to 'cartesia')."""
    return (
        current_app.config.get("VOICE_CLONING_PROVIDER")
        or os.environ.get("VOICE_CLONING_PROVIDER", "cartesia")
    ).strip().lower() or "cartesia"


class CartesiaVoiceCloningProvider:
    """Cartesia REST adapter for instant voice cloning and multilingual TTS synthesis."""

    name = "cartesia"
    supported_languages = tuple(CARTESIA_LANGUAGE_CODES.keys())

    def _get_api_key(self) -> str:
        if "CARTESIA_API_KEY" in current_app.config:
            return str(current_app.config.get("CARTESIA_API_KEY") or "").strip()
        return os.environ.get("CARTESIA_API_KEY", "").strip()

    def _get_model(self) -> str:
        return (
            current_app.config.get("CARTESIA_MODEL")
            or os.environ.get("CARTESIA_MODEL", "sonic-3.6")
        ).strip() or "sonic-3.6"

    def _get_api_version(self) -> str:
        return (
            current_app.config.get("CARTESIA_API_VERSION")
            or os.environ.get("CARTESIA_API_VERSION", "2026-08-14")
        ).strip() or "2026-08-14"

    def is_configured(self) -> bool:
        return bool(self._get_api_key())

    def _require_headers(self) -> tuple[dict[str, str], str]:
        api_key = self._get_api_key()
        if not api_key:
            raise VoiceCloningConfigError(
                "Cartesia voice cloning is not configured. Add CARTESIA_API_KEY to your .env file to create or play custom voices."
            )
        return {
            "Authorization": f"Bearer {api_key}",
            "Cartesia-Version": self._get_api_version(),
        }, api_key

    def _map_http_error(self, resp: requests.Response, api_key: str, action: str) -> VoiceCloningServiceError:
        status = resp.status_code
        detail = ""
        try:
            body = resp.json()
            if isinstance(body, dict):
                detail = str(body.get("error") or body.get("message") or body.get("detail") or "")
        except ValueError:
            detail = ""

        safe_detail = _sanitize_secret(detail, api_key)

        if status in (401, 403):
            return VoiceCloningServiceError(
                "Cartesia API credentials were rejected or lack voice cloning permission. Check CARTESIA_API_KEY and your Cartesia plan.",
                status_code=502,
            )
        if status == 402:
            return VoiceCloningServiceError(
                "Cartesia voice cloning requires an active paid plan or sufficient credits.",
                status_code=402,
            )
        if status == 429:
            return VoiceCloningServiceError(
                "Cartesia rate limit or credit quota exceeded. Please try again shortly.",
                status_code=429,
            )
        if status == 400 or status == 422:
            msg = f"Cartesia rejected the {action} request"
            if safe_detail:
                msg = f"{msg}: {safe_detail[:180]}"
            return VoiceCloningServiceError(msg, status_code=400)
        if status >= 500:
            return VoiceCloningServiceError(
                "Cartesia voice service is temporarily unavailable. Please try again shortly.",
                status_code=503,
            )
        return VoiceCloningServiceError(
            f"Cartesia {action} failed (HTTP {status}).",
            status_code=502,
        )

    def clone_voice(self, name: str, audio_bytes: bytes, mime_type: str, filename: str) -> str:
        """Upload sample audio to Cartesia /voices/clone and return the provider voice ID."""
        headers, api_key = self._require_headers()
        try:
            resp = requests.post(
                f"{CARTESIA_API_BASE}/voices/clone",
                headers=headers,
                data={"name": name},
                files={"clip": (filename, audio_bytes, mime_type)},
                timeout=30,
            )
        except (requests.Timeout, requests.ConnectionError) as exc:
            raise VoiceCloningServiceError(
                "Could not reach Cartesia voice cloning service. Please try again.",
                status_code=503,
            ) from exc
        except requests.RequestException as exc:
            raise VoiceCloningServiceError(
                "Network error while creating custom voice.",
                status_code=502,
            ) from exc

        if not resp.ok:
            raise self._map_http_error(resp, api_key, "voice cloning")

        try:
            payload = resp.json()
        except ValueError as exc:
            raise VoiceCloningServiceError("Cartesia returned an invalid response while cloning voice.") from exc

        voice_id = str((payload or {}).get("id") or "").strip()
        if not voice_id:
            raise VoiceCloningServiceError("Cartesia did not return a voice ID.")
        return voice_id

    def synthesize_speech(self, provider_voice_id: str, text: str, language: str) -> tuple[bytes, str]:
        """Generate WAV audio bytes via Cartesia /tts/bytes for a supported language."""
        lang_code = CARTESIA_LANGUAGE_CODES.get(language)
        if not lang_code:
            raise VoiceCloningServiceError(
                f"Custom voice does not support {language}. Switch to Auto-select to hear this reply.",
                status_code=400,
            )

        headers, api_key = self._require_headers()
        headers["Content-Type"] = "application/json"
        body = {
            "model_id": self._get_model(),
            "transcript": text,
            "voice": {"mode": "id", "id": provider_voice_id},
            "output_format": {
                "container": "wav",
                "encoding": "pcm_s16le",
                "sample_rate": 24000,
            },
            "language": lang_code,
        }

        try:
            resp = requests.post(
                f"{CARTESIA_API_BASE}/tts/bytes",
                headers=headers,
                json=body,
                timeout=30,
            )
        except (requests.Timeout, requests.ConnectionError) as exc:
            raise VoiceCloningServiceError(
                "Could not reach Cartesia text-to-speech service. Please try again.",
                status_code=503,
            ) from exc
        except requests.RequestException as exc:
            raise VoiceCloningServiceError(
                "Network error while generating custom voice speech.",
                status_code=502,
            ) from exc

        if not resp.ok:
            raise self._map_http_error(resp, api_key, "speech synthesis")

        audio_bytes = resp.content or b""
        if not audio_bytes:
            raise VoiceCloningServiceError("Cartesia returned empty audio output.")
        return audio_bytes, "audio/wav"

    def delete_voice(self, provider_voice_id: str) -> None:
        """Remove a cloned voice from Cartesia (ignores missing/404 voices)."""
        if not self.is_configured():
            return
        headers, api_key = self._require_headers()
        try:
            resp = requests.delete(
                f"{CARTESIA_API_BASE}/voices/{provider_voice_id}",
                headers=headers,
                timeout=15,
            )
        except requests.RequestException:
            return
        if resp.status_code == 404 or resp.ok:
            return
        raise self._map_http_error(resp, api_key, "voice deletion")


def get_voice_cloning_provider(provider_name: str | None = None) -> CartesiaVoiceCloningProvider:
    """Resolve the active modular voice-cloning provider adapter."""
    chosen = (provider_name or get_active_cloning_provider_name()).strip().lower()
    if chosen == "cartesia":
        return CartesiaVoiceCloningProvider()
    raise VoiceCloningConfigError(
        f"Voice cloning provider '{chosen}' is not supported or not configured."
    )


def is_voice_cloning_configured() -> bool:
    """Return True when the active voice cloning provider has API credentials configured."""
    try:
        return get_voice_cloning_provider().is_configured()
    except VoiceCloningConfigError:
        return False


def _get_custom_voice_upload_root() -> Path:
    root = Path(current_app.config["CUSTOM_VOICE_UPLOAD_DIR"]).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def list_custom_voices(
    owner: User | None = None,
    guest_id: str | None = None,
) -> list[CustomVoice]:
    """Return custom voices belonging strictly to the current user or guest session."""
    if owner is not None:
        return (
            CustomVoice.query.filter_by(owner_id=owner.id)
            .order_by(CustomVoice.created_at.desc(), CustomVoice.id.desc())
            .all()
        )
    if guest_id:
        return (
            CustomVoice.query.filter(
                CustomVoice.owner_id.is_(None),
                CustomVoice.guest_session_id == guest_id,
            )
            .order_by(CustomVoice.created_at.desc(), CustomVoice.id.desc())
            .all()
        )
    return []


def get_owned_custom_voice(
    public_id: str,
    owner: User | None = None,
    guest_id: str | None = None,
) -> tuple[CustomVoice | None, bool]:
    """Fetch a custom voice by public_id and verify whether the viewer owns it."""
    clean_id = (public_id or "").strip()
    if not clean_id:
        return None, False

    voice = CustomVoice.query.filter_by(public_id=clean_id).first()
    if voice is None:
        return None, False

    if owner is not None:
        return voice, voice.owner_id == owner.id
    if guest_id:
        return voice, (voice.owner_id is None and voice.guest_session_id == guest_id)
    return voice, False


def create_custom_voice(
    name: str,
    file_storage,
    consent_confirmed: bool,
    owner: User | None = None,
    guest_id: str | None = None,
) -> CustomVoice:
    """Validate consent and audio sample, store privately, clone via Cartesia, and save DB row."""
    if not consent_confirmed:
        raise VoiceValidationError(
            "You must confirm that you own this voice or have explicit permission from the speaker.",
            status_code=400,
        )

    clean_name = " ".join((name or "").strip().split())
    if not clean_name:
        raise VoiceValidationError("Please enter a name for your custom voice.", status_code=400)
    if len(clean_name) > 80:
        raise VoiceValidationError("Custom voice name must be 80 characters or fewer.", status_code=400)

    provider = get_voice_cloning_provider()
    if not provider.is_configured():
        raise VoiceCloningConfigError(
            "Cartesia voice cloning is not configured. Add CARTESIA_API_KEY to your .env file to create custom voices."
        )

    max_bytes = int(current_app.config.get("CUSTOM_VOICE_MAX_BYTES", 10 * 1024 * 1024))
    raw_bytes, verified_mime, sample_filename = read_and_validate_audio_upload(
        file_storage,
        max_bytes=max_bytes,
    )

    upload_root = _get_custom_voice_upload_root()
    target_path = (upload_root / sample_filename).resolve()
    if target_path.parent != upload_root:
        raise VoiceValidationError("Invalid custom voice storage path.", status_code=400)

    target_path.write_bytes(raw_bytes)
    provider_voice_id = None

    try:
        provider_voice_id = provider.clone_voice(
            name=clean_name,
            audio_bytes=raw_bytes,
            mime_type=verified_mime,
            filename=sample_filename,
        )

        now = utc_now()
        custom_voice = CustomVoice(
            owner_id=owner.id if owner else None,
            guest_session_id=None if owner else guest_id,
            name=clean_name,
            provider=provider.name,
            provider_voice_id=provider_voice_id,
            sample_filename=sample_filename,
            sample_mime_type=verified_mime,
            sample_size_bytes=len(raw_bytes),
            consent_confirmed=True,
            consent_confirmed_at=now,
            created_at=now,
        )
        custom_voice.supported_languages = list(provider.supported_languages)
        db.session.add(custom_voice)
        db.session.commit()
        return custom_voice
    except Exception:
        db.session.rollback()
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        if provider_voice_id:
            try:
                provider.delete_voice(provider_voice_id)
            except Exception:
                pass
        raise


def synthesize_with_custom_voice(
    custom_voice: CustomVoice,
    text: str | None = None,
    language: str | None = None,
) -> tuple[bytes, str]:
    """Synthesize speech for an owner's custom voice after validating language compatibility."""
    resolved_language = "English"
    if language is not None and str(language).strip():
        normalized = normalize_language(language)
        if not normalized:
            raise VoiceCloningServiceError(
                f"Custom voice does not support '{language}'. Switch to Auto-select to hear this reply.",
                status_code=400,
            )
        resolved_language = normalized

    supported = custom_voice.supported_languages
    if supported and resolved_language not in supported:
        raise VoiceCloningServiceError(
            f"Custom voice '{custom_voice.name}' does not support {resolved_language}. Switch to Auto-select to hear this reply.",
            status_code=400,
        )

    clean_text = (text or "").strip()
    if not clean_text:
        clean_text = PREVIEW_SAMPLES_BY_LANGUAGE.get(
            resolved_language,
            PREVIEW_SAMPLES_BY_LANGUAGE["English"],
        )
    if len(clean_text) > 5000:
        clean_text = clean_text[:5000]

    provider = get_voice_cloning_provider(custom_voice.provider)
    return provider.synthesize_speech(
        provider_voice_id=custom_voice.provider_voice_id,
        text=clean_text,
        language=resolved_language,
    )


def delete_custom_voice(custom_voice: CustomVoice) -> None:
    """Delete a custom voice from the provider (when configured), disk, and SQLite."""
    try:
        provider = get_voice_cloning_provider(custom_voice.provider)
        if provider.is_configured() and custom_voice.provider_voice_id:
            provider.delete_voice(custom_voice.provider_voice_id)
    except VoiceCloningConfigError:
        pass

    safe_name = Path(custom_voice.sample_filename).name
    if safe_name == custom_voice.sample_filename:
        upload_root = _get_custom_voice_upload_root()
        target_path = (upload_root / safe_name).resolve()
        if target_path.parent == upload_root and target_path.is_file():
            target_path.unlink(missing_ok=True)

    db.session.delete(custom_voice)
    db.session.commit()
