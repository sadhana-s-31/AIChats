"""Gemini API integration service for AI Circle.

Loads GEMINI_API_KEY securely from Flask config / .env via python-dotenv,
sends multi-turn conversation history to the Gemini REST API using requests,
and returns friendly, sanitized errors when configuration or API calls fail.
"""

import base64
import json
import os
import re
import time

import requests
from flask import current_app

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image"
FALLBACK_GEMINI_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.5-flash",
)
FALLBACK_GEMINI_IMAGE_MODELS = (
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-image-preview",
    "gemini-3.1-flash-lite-image",
)
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class AIConfigurationError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or unconfigured."""


class AIServiceError(RuntimeError):
    """Raised when the Gemini API request fails or returns an invalid response."""


def _get_gemini_api_key() -> str:
    """Read GEMINI_API_KEY from Flask config or environment without exposing it."""
    return (
        current_app.config.get("GEMINI_API_KEY")
        or os.environ.get("GEMINI_API_KEY", "")
    ).strip()


def _get_gemini_model() -> str:
    """Return the configured Gemini model name, normalized for the REST endpoint."""
    raw = (
        current_app.config.get("GEMINI_MODEL")
        or os.environ.get("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
    ).strip()
    normalized = raw.lower()
    if normalized.startswith("models/"):
        normalized = normalized[len("models/") :]
    return normalized or DEFAULT_GEMINI_MODEL


def get_configured_provider() -> str | None:
    """Return 'gemini' when GEMINI_API_KEY is configured, otherwise None."""
    if _get_gemini_api_key():
        return "gemini"
    return None


def is_ai_configured() -> bool:
    """Return True if GEMINI_API_KEY is configured."""
    return bool(_get_gemini_api_key())


def _sanitize_error_text(text: str, api_key: str) -> str:
    """Ensure the secret API key is never included in any error message."""
    if api_key and api_key in text:
        return text.replace(api_key, "[REDACTED]")
    return text


def _build_system_instruction(
    model_choice: str | None,
    preferred_language: str | None = None,
    requester_name: str | None = None,
    custom_instructions: str | None = None,
) -> str:
    """Build system instructions with workspace mode, multilingual response rules, and custom per-conversation instructions."""
    base_role = (
        "You are Circle AI in Group Copilot mode inside AI Circle. "
        "Help teams collaborate clearly, synthesize ideas, and suggest next steps."
        if model_choice == "Group Copilot"
        else "You are Circle AI, a helpful, clear, and collaborative assistant inside AI Circle."
    )

    target_lang = (preferred_language or "English").strip() or "English"
    requester_note = (
        f" In this shared conversation, address the latest request from {requester_name}."
        if requester_name
        else ""
    )

    multilingual_rules = (
        " You understand messages written in any language, including mixed-language text, "
        "informal phrasing, and abbreviations."
        f"{requester_note}"
        f" Always write your entire response naturally in {target_lang}, "
        "even if the user's message or earlier messages in the conversation are in other languages. "
        "Do not translate or rewrite the user's original messages unless explicitly asked."
    )

    custom_section = ""
    if custom_instructions and custom_instructions.strip():
        cleaned = custom_instructions.strip()
        custom_section = (
            f"\n\nPer-Conversation Instructions:\n"
            f"The user has configured the following custom behavioral instructions for this conversation. "
            f"Adhere strictly to them:\n{cleaned}"
        )

    return base_role + multilingual_rules + custom_section


def _format_history_for_gemini(
    messages: list[dict],
    preferred_language: str | None = None,
    requester_name: str | None = None,
) -> list[dict]:
    """Convert stored messages to Gemini format and attach a turn-level language directive.

    Stored user messages in SQLite are never modified; the language directive is
    appended only to the ephemeral API payload so prior turns in other languages
    do not override the user's current language preference.
    """
    contents = []
    for msg in messages:
        content_text = (msg.get("content") or "").strip()
        if not content_text:
            continue
        role = "model" if msg.get("role") == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": content_text}]})

    if contents and contents[-1]["role"] == "user":
        target_lang = (preferred_language or "English").strip() or "English"
        who = f" from {requester_name}" if requester_name else ""
        directive = (
            f"[Response language requirement: Understand the user's message{who} above "
            f"even if it uses another language, shorthand, slang, or mixed languages, "
            f"and write your ENTIRE response strictly in {target_lang} only—regardless "
            f"of the language used in earlier conversation turns.]"
        )
        contents[-1]["parts"].append({"text": directive})

    return contents


def _map_gemini_http_error(response: requests.Response, api_key: str) -> str:
    """Translate Gemini HTTP error responses into friendly user-facing messages."""
    status = response.status_code
    err_message = ""
    err_status = ""

    try:
        payload = response.json()
        err_obj = payload.get("error") or {}
        err_message = str(err_obj.get("message") or "")
        err_status = str(err_obj.get("status") or "")
    except ValueError:
        err_message = ""

    combined = f"{err_status} {err_message}".lower()

    if status in (401, 403) or (
        status == 400 and ("api key" in combined or "api_key_invalid" in combined)
    ):
        return (
            "Your Gemini API key appears invalid or lacks permission. "
            "Please check GEMINI_API_KEY in your .env file and restart the server."
        )

    if status == 429 or "quota" in combined or "resource_exhausted" in combined:
        return (
            "Gemini API quota or rate limit was exceeded. "
            "Please wait a moment or check your Google AI Studio quota."
        )

    if status == 404 or "not_found" in combined:
        return (
            "The configured Gemini model could not be found or is unavailable for your key. "
            "Verify GEMINI_MODEL in your .env file (recommended: gemini-3.5-flash-lite)."
        )

    if status >= 500:
        return "Gemini is temporarily unavailable due to a server error. Please try again shortly."

    safe_detail = _sanitize_error_text(err_message, api_key)
    if safe_detail:
        return f"Gemini could not complete the request ({safe_detail[:180]})."
    return f"Gemini returned an error (HTTP {status}). Please try again."


def _execute_gemini_request(
    payload: dict,
    preferred_models: tuple[str, ...] | list[str] | None = None,
) -> tuple[str, str]:
    """Send a generateContent payload with model fallback and return (text, model_used)."""
    api_key = _get_gemini_api_key()
    if not api_key:
        raise AIConfigurationError(
            "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your local .env file and restart the server."
        )

    model_name = _get_gemini_model()
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }

    if preferred_models:
        candidate_models = list(dict.fromkeys(preferred_models))
    else:
        candidate_models = [model_name] + [
            m for m in FALLBACK_GEMINI_MODELS if m != model_name
        ]

    response = None
    used_model = model_name
    last_exc: Exception | None = None

    for idx, candidate in enumerate(candidate_models):
        url = f"{GEMINI_API_BASE}/{candidate}:generateContent"
        try:
            resp = requests.post(url, json=payload, headers=headers, timeout=30)
        except (requests.Timeout, requests.ConnectionError) as exc:
            last_exc = exc
            if idx < len(candidate_models) - 1:
                time.sleep(0.4)
                continue
            if isinstance(exc, requests.Timeout):
                raise AIServiceError(
                    "The Gemini request timed out. Please try again in a moment."
                ) from exc
            raise AIServiceError(
                "Could not connect to the Gemini API. Please check your internet connection."
            ) from exc
        except requests.RequestException as exc:
            raise AIServiceError(
                "A network error occurred while contacting Gemini. Please try again."
            ) from exc

        if resp.ok:
            response = resp
            used_model = candidate
            break

        if (resp.status_code >= 500 or resp.status_code == 429) and idx < len(candidate_models) - 1:
            response = resp
            time.sleep(0.4)
            continue

        raise AIServiceError(_map_gemini_http_error(resp, api_key))

    if response is None:
        raise AIServiceError(
            "Could not reach the Gemini API. Please try again in a moment."
        ) from last_exc

    if not response.ok:
        raise AIServiceError(_map_gemini_http_error(response, api_key))

    try:
        data = response.json()
    except ValueError as exc:
        raise AIServiceError("Received an invalid JSON response from Gemini.") from exc

    prompt_feedback = data.get("promptFeedback") or {}
    if prompt_feedback.get("blockReason"):
        raise AIServiceError(
            "Gemini could not respond to this prompt due to safety filters."
        )

    candidates = data.get("candidates") or []
    if not candidates:
        raise AIServiceError("Gemini did not return any response candidates.")

    first_candidate = candidates[0] or {}
    finish_reason = first_candidate.get("finishReason")
    parts = (first_candidate.get("content") or {}).get("parts") or []
    reply_text = "".join(
        part.get("text", "")
        for part in parts
        if isinstance(part, dict) and not part.get("thought")
    ).strip()

    if not reply_text:
        if finish_reason == "SAFETY":
            raise AIServiceError("Gemini blocked the response due to safety settings.")
        raise AIServiceError("Gemini returned an empty response. Please try rephrasing.")

    return reply_text, used_model


def is_non_translatable_text(text: str) -> bool:
    """Return True if text has no natural-language words (e.g., numbers, URLs, or code only)."""
    raw = (text or "").strip()
    if not raw:
        return True

    stripped = re.sub(r"```[\s\S]*?```", " ", raw)
    stripped = re.sub(r"`[^`\n]+`", " ", stripped)
    stripped = re.sub(r"https?://\S+", " ", stripped)
    return not any(ch.isalpha() for ch in stripped)


def _extract_balanced_json_object(text: str) -> str | None:
    """Find the first balanced {...} JSON object substring, respecting string literals."""
    start = text.find("{")
    while start != -1:
        depth = 0
        in_string = False
        escaped = False
        for idx in range(start, len(text)):
            ch = text[idx]
            if in_string:
                if escaped:
                    escaped = False
                elif ch == "\\":
                    escaped = True
                elif ch == '"':
                    in_string = False
                continue

            if ch == '"':
                in_string = True
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    return text[start : idx + 1]
        start = text.find("{", start + 1)
    return None


def _parse_gemini_json(raw_reply: str, service_label: str) -> dict:
    """Parse a JSON object from Gemini output, supporting fences and surrounding text."""
    cleaned = (raw_reply or "").strip()
    if not cleaned:
        raise AIServiceError(f"{service_label} returned an empty JSON response.")

    candidates: list[str] = [cleaned]

    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned, re.IGNORECASE)
    if fence_match:
        fenced_body = fence_match.group(1).strip()
        if fenced_body:
            candidates.insert(0, fenced_body)

    for candidate in list(candidates):
        extracted = _extract_balanced_json_object(candidate)
        if extracted and extracted not in candidates:
            candidates.append(extracted)

    parsed = None
    last_exc: Exception | None = None
    for candidate in candidates:
        try:
            obj = json.loads(candidate)
        except ValueError as exc:
            last_exc = exc
            continue
        if not isinstance(obj, dict):
            raise AIServiceError(f"{service_label} returned an unexpected JSON structure.")
        parsed = obj
        break

    if parsed is None:
        raise AIServiceError(f"{service_label} returned an invalid JSON response.") from last_exc

    return parsed


def translate_message_text(
    text: str,
    target_language: str,
    preserve_markdown: bool = False,
) -> dict:
    """Translate a chat message into target_language via Gemini, detecting source language.

    Returns dict: {"source_language": str, "already_target": bool, "translated_content": str | None}.
    """
    clean_text = (text or "").strip()
    target = (target_language or "English").strip() or "English"

    if is_non_translatable_text(clean_text):
        return {
            "source_language": target,
            "already_target": True,
            "translated_content": None,
        }

    markdown_rule = (
        "Preserve all Markdown headings, bold/italic formatting, bullet/numbered lists, "
        "inline code (`...`), fenced code blocks (```...```), and URLs verbatim without translating code identifiers or URLs."
        if preserve_markdown
        else "Preserve any inline code (`...`), fenced code blocks (```...```), URLs, emojis, and line breaks verbatim."
    )

    system_text = (
        "You are an accurate multilingual message translator for a collaborative chat app. "
        "Detect the primary language of the input message (including informal text, slang, or abbreviations). "
        f"Translate it naturally into {target} while preserving original meaning and tone. "
        f"{markdown_rule} "
        f"If the message is already primarily written in {target}, set already_target to true and translated_text to an empty string. "
        "Return ONLY valid JSON matching: "
        '{"source_language": "<LanguageName>", "already_target": <true|false>, "translated_text": "<string>"}.'
    )

    payload = {
        "systemInstruction": {"parts": [{"text": system_text}]},
        "contents": [{"role": "user", "parts": [{"text": clean_text}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.1,
        },
    }

    raw_reply, _ = _execute_gemini_request(payload)
    parsed = _parse_gemini_json(raw_reply, "Translation service")

    source_lang = str(parsed.get("source_language") or "Unknown").strip()[:32] or "Unknown"
    already_target = bool(parsed.get("already_target")) or (source_lang.lower() == target.lower())
    translated_text = str(parsed.get("translated_text") or "").strip()

    if already_target or not translated_text:
        return {
            "source_language": source_lang,
            "already_target": True,
            "translated_content": None,
        }

    return {
        "source_language": source_lang,
        "already_target": False,
        "translated_content": translated_text,
    }


def _has_tamil_script(text: str) -> bool:
    return any("\u0b80" <= ch <= "\u0bff" for ch in text)


def _has_devanagari_script(text: str) -> bool:
    return any("\u0900" <= ch <= "\u097f" for ch in text)


def _has_latin_letters(text: str) -> bool:
    return any(("a" <= ch <= "z") or ("A" <= ch <= "Z") for ch in text)


def _is_transcript_script_mismatch(language: str, transcript: str) -> bool:
    """Return True if transcript script clearly contradicts the detected spoken language."""
    lang = (language or "").strip().lower()
    text = (transcript or "").strip()
    if not text:
        return True

    has_tamil = _has_tamil_script(text)
    has_deva = _has_devanagari_script(text)
    has_latin = _has_latin_letters(text)

    if "tanglish" in lang or ("tamil" in lang and "english" in lang):
        # Mixed Tamil + English must never contain Devanagari, and should contain Tamil or Latin speech
        return has_deva or not (has_tamil or has_latin)

    if "tamil" in lang:
        # Pure Tamil must be written in Tamil script, never Devanagari or Romanization
        return has_deva or not has_tamil

    if "hindi" in lang:
        # Pure Hindi must be written in Devanagari script, never Tamil script or Romanization
        return has_tamil or not has_deva

    if "english" in lang:
        return has_deva or has_tamil or not has_latin

    return False


class _RetryableTranscriptionError(AIServiceError):
    """Internal error signaling malformed/incomplete transcription output safe for retry."""


def _validate_transcription_payload(parsed: dict) -> tuple[str, str, bool]:
    """Validate required fields from transcription JSON without guessing missing data."""
    if "has_speech" in parsed and not isinstance(parsed.get("has_speech"), bool):
        raise _RetryableTranscriptionError(
            "Transcription service returned an invalid speech indicator."
        )

    has_speech = parsed.get("has_speech")
    raw_transcript = parsed.get("transcript")
    if has_speech is False:
        return "", "Unknown", False

    if "transcript" not in parsed or not isinstance(raw_transcript, str):
        raise _RetryableTranscriptionError(
            "Transcription service response was missing the transcript field."
        )

    transcript = raw_transcript.strip()
    if has_speech is None and not transcript:
        return "", "Unknown", False

    raw_lang = parsed.get("spoken_language")
    if raw_lang is None:
        raw_lang = parsed.get("language")
    if not isinstance(raw_lang, str) or not raw_lang.strip():
        raise _RetryableTranscriptionError(
            "Transcription service response was missing the spoken language field."
        )

    language = raw_lang.strip()[:32]
    return transcript, language, True


def transcribe_audio_bytes(
    audio_bytes: bytes,
    mime_type: str,
    hint_language: str | None = None,
) -> dict:
    """Transcribe spoken audio bytes using Gemini multimodal input without translating.

    Detects the spoken language solely from the audio itself (never constrained by
    preferred chat response language) and enforces native script output.

    Returns dict: {"transcript": str, "language": str}.
    Raises AIConfigurationError if GEMINI_API_KEY is missing.
    Raises AIServiceError if transcription fails or no intelligible speech is detected.
    """
    _ = hint_language  # Audio language must come from speech acoustics, not chat reply settings.

    if not audio_bytes:
        raise AIServiceError("Voice audio is empty and cannot be transcribed.")

    base_mime = (mime_type or "audio/webm").split(";")[0].strip().lower()
    if base_mime == "audio/x-wav":
        base_mime = "audio/wav"

    encoded_audio = base64.b64encode(audio_bytes).decode("ascii")

    def _run_transcription_attempt(
        retry_reason: str = "",
        preferred_models: tuple[str, ...] | list[str] | None = None,
    ) -> tuple[str, str, bool]:
        retry_clause = f"\n{retry_reason.strip()}" if retry_reason else ""

        system_text = (
            "You are an expert multilingual speech-to-text transcriber for AI Circle. "
            "Detect the spoken language ONLY from the acoustics, phonology, and words in the audio recording itself.\n"
            "Rules:\n"
            "1. Identify spoken_language accurately before writing transcript. Carefully distinguish:\n"
            "   - Tamil (Dravidian language; endings like -லாமா, -ங்க, -இருக்கு, -போறேன், -மாட்டேன்): "
            "MUST transcribe in proper Tamil Unicode script (தமிழ்), NEVER Devanagari/Hindi and NEVER Roman transliteration.\n"
            "   - Hindi (Indo-Aryan language; markers like है, हूँ, क्या, कैसे, कर, पढ़के): "
            "MUST transcribe in Hindi Devanagari script (हिन्दी), NEVER Tamil script and NEVER Roman transliteration.\n"
            "   - English: transcribe in standard English.\n"
            "   - Tanglish (code-switched Tamil + English): set spoken_language to 'Tanglish', transcribe Tamil words in Tamil script "
            "and English words in English (or standard Tamil+English mix), and NEVER use Devanagari.\n"
            "   - Any other spoken language (Chinese, Korean, Japanese, Spanish, French, Arabic, etc.): use its native script.\n"
            "2. Transcribe verbatim what was spoken. Do NOT translate, paraphrase, answer, or invent words.\n"
            "3. Even for short 1-2 word phrases, never confuse Tamil pronunciation with Hindi Devanagari.\n"
            "4. If the audio has only silence, noise, or unintelligible sound, set has_speech to false and transcript to empty string.\n"
            "5. Write Unicode characters directly as raw UTF-8 text inside JSON strings — NEVER output \\uXXXX escape sequences.\n"
            f"{retry_clause}\n"
            "Return ONLY valid JSON matching:\n"
            '{"has_speech": <true|false>, "spoken_language": "<LanguageName>", "script": "<ScriptName>", "transcript": "<string>"}.'
        )

        payload = {
            "systemInstruction": {"parts": [{"text": system_text}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "inlineData": {
                                "mimeType": base_mime,
                                "data": encoded_audio,
                            }
                        },
                        {
                            "text": (
                                "Identify the actual spoken language from this audio and transcribe the exact spoken words "
                                "in their proper native UTF-8 script without translating or answering."
                            )
                        },
                    ],
                }
            ],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.0,
            },
        }

        raw_reply, _ = _execute_gemini_request(payload, preferred_models=preferred_models)
        try:
            parsed = _parse_gemini_json(raw_reply, "Transcription service")
        except AIServiceError as exc:
            raise _RetryableTranscriptionError(str(exc)) from exc

        return _validate_transcription_payload(parsed)

    def _build_retry_models() -> list[str]:
        retry_models = [m for m in reversed(FALLBACK_GEMINI_MODELS)]
        model_now = _get_gemini_model()
        if model_now not in retry_models:
            retry_models.append(model_now)
        return retry_models

    try:
        transcript, language, has_speech = _run_transcription_attempt()
    except _RetryableTranscriptionError as exc:
        transcript, language, has_speech = _run_transcription_attempt(
            retry_reason=(
                "CRITICAL RETRY INSTRUCTION: Return strictly valid JSON with keys "
                '"has_speech", "spoken_language", "script", and "transcript". '
                "Write all Unicode characters directly as raw UTF-8 text (never use \\uXXXX escape sequences)."
            ),
            preferred_models=_build_retry_models(),
        )

    if not has_speech or not transcript:
        raise AIServiceError(
            "No intelligible speech was detected in this voice message."
        )

    if _is_transcript_script_mismatch(language, transcript):
        transcript, language, has_speech = _run_transcription_attempt(
            retry_reason=(
                "CRITICAL RETRY INSTRUCTION: Your previous output used the wrong writing script or Romanization. "
                "Listen again carefully to the exact sounds in the audio: "
                "if Tamil words are spoken (even short 1-2 word phrases like 'படிக்கலாமா?', 'பேசலாமா?', 'வணக்கம்'), "
                "you MUST write Tamil words in raw UTF-8 Tamil Unicode script (தமிழ்), NEVER Roman letters (e.g., never 'padikkalama') "
                "and NEVER Hindi Devanagari script (e.g., never 'पढ़के लामा'). "
                "If Hindi words are spoken, you MUST write them in raw UTF-8 Devanagari script (हिन्दी)."
            ),
            preferred_models=_build_retry_models(),
        )
        if not has_speech or not transcript:
            raise AIServiceError(
                "No intelligible speech was detected in this voice message."
            )
        if _is_transcript_script_mismatch(language, transcript):
            raise AIServiceError(
                f"Voice transcription returned mismatched script for {language}. Please speak clearly and try again."
            )

    return {
        "transcript": transcript,
        "language": language,
    }


def generate_ai_reply(
    messages: list[dict],
    model_choice: str | None = None,
    preferred_language: str | None = None,
    requester_name: str | None = None,
    custom_instructions: str | None = None,
) -> tuple[str, str]:
    """Generate a Gemini AI reply using full history and requester language preference.

    Returns (reply_text, model_used).
    Raises AIConfigurationError if GEMINI_API_KEY is missing.
    Raises AIServiceError with a friendly message on API or network failures.
    """
    contents = _format_history_for_gemini(
        messages,
        preferred_language=preferred_language,
        requester_name=requester_name,
    )
    if not contents:
        raise AIServiceError("Cannot generate a response for an empty conversation.")

    payload = {
        "systemInstruction": {
            "parts": [
                {
                    "text": _build_system_instruction(
                        model_choice,
                        preferred_language=preferred_language,
                        requester_name=requester_name,
                        custom_instructions=custom_instructions,
                    )
                }
            ]
        },
        "contents": contents,
    }

    reply_text, used_model = _execute_gemini_request(payload)
    display_model = model_choice if model_choice and model_choice != "AI Model" else used_model
    return reply_text, display_model


def _sniff_generated_image_mime(
    raw_bytes: bytes,
    declared_mime: str | None = None,
    *,
    allow_declared_fallback: bool = True,
) -> str:
    """Detect valid PNG, JPEG, or WEBP image bytes from magic header."""
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return "image/webp"
    if allow_declared_fallback:
        clean = (declared_mime or "").split(";", 1)[0].strip().lower()
        if clean in ("image/png", "image/jpeg", "image/webp"):
            return clean
    return ""


def _generate_image_via_gemini(prompt: str) -> tuple[bytes, str, str | None, str]:
    """Generate an image via Gemini generateContent image-capable models."""
    api_key = _get_gemini_api_key()
    if not api_key:
        raise AIConfigurationError(
            "GEMINI_API_KEY is not configured. Add it to your .env file to generate AI images."
        )

    raw_model = (
        current_app.config.get("GEMINI_IMAGE_MODEL")
        or os.environ.get("GEMINI_IMAGE_MODEL", DEFAULT_GEMINI_IMAGE_MODEL)
    ).strip().lower()
    if raw_model.startswith("models/"):
        raw_model = raw_model[len("models/") :]
    primary_model = raw_model or DEFAULT_GEMINI_IMAGE_MODEL

    candidate_models: list[str] = []
    for m in (primary_model, *FALLBACK_GEMINI_IMAGE_MODELS):
        if m and m not in candidate_models:
            candidate_models.append(m)

    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
    }

    last_error = "Gemini could not generate an image right now. Please try again."
    for model_name in candidate_models:
        endpoint = f"{GEMINI_API_BASE}/{model_name}:generateContent"
        try:
            response = requests.post(
                endpoint,
                params={"key": api_key},
                json=payload,
                timeout=60,
            )
        except requests.Timeout as exc:
            raise AIServiceError(
                "Image generation timed out while waiting for Gemini. Please try again."
            ) from exc
        except requests.RequestException as exc:
            safe = _sanitize_error_text(str(exc), api_key)
            raise AIServiceError(
                f"Could not connect to Gemini image service ({safe[:160]})."
            ) from exc

        if response.status_code == 200:
            try:
                data = response.json()
            except ValueError as exc:
                raise AIServiceError("Gemini returned an invalid image response.") from exc

            candidates = data.get("candidates") or []
            if not candidates:
                block_reason = (data.get("promptFeedback") or {}).get("blockReason")
                if block_reason:
                    raise AIServiceError(
                        "The image prompt was blocked by the AI safety filter. Please try another description."
                    )
                raise AIServiceError("Gemini returned no image for this description.")

            parts = (candidates[0].get("content") or {}).get("parts") or []
            image_bytes = b""
            detected_mime = ""
            caption_chunks: list[str] = []

            for part in parts:
                if "text" in part and part.get("text"):
                    caption_chunks.append(str(part["text"]).strip())
                inline = part.get("inlineData") or part.get("inline_data")
                if inline and inline.get("data") and not image_bytes:
                    try:
                        raw_img = base64.b64decode(inline["data"])
                    except Exception:
                        raw_img = b""
                    if raw_img:
                        mime = _sniff_generated_image_mime(
                            raw_img, inline.get("mimeType") or inline.get("mime_type")
                        )
                        if mime:
                            image_bytes = raw_img
                            detected_mime = mime

            if not image_bytes or not detected_mime:
                finish_reason = str(candidates[0].get("finishReason") or "").upper()
                if "SAFETY" in finish_reason:
                    raise AIServiceError(
                        "The image could not be generated due to safety filters. Try rephrasing your prompt."
                    )
                raise AIServiceError(
                    "Gemini did not return image data for this prompt. Try a clearer visual description."
                )

            caption = " ".join(c for c in caption_chunks if c).strip() or None
            return image_bytes, detected_mime, caption, model_name

        last_error = _map_gemini_http_error(response, api_key)
        if response.status_code == 404:
            continue
        if response.status_code == 429:
            last_error = (
                "Gemini image generation quota or rate limit was exceeded. "
                "Please wait a moment or check your Google AI Studio plan/billing for image models."
            )
        raise AIServiceError(last_error)

    raise AIServiceError(last_error)


def _generate_image_via_openai(prompt: str) -> tuple[bytes, str, str | None, str]:
    """Generate an image using OpenAI Images API when OPENAI_API_KEY is configured."""
    api_key = (
        current_app.config.get("OPENAI_API_KEY") or os.environ.get("OPENAI_API_KEY", "")
    ).strip()
    if not api_key:
        raise AIConfigurationError("OPENAI_API_KEY is not configured.")

    model_name = (
        current_app.config.get("OPENAI_IMAGE_MODEL")
        or os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-1")
    ).strip() or "gpt-image-1"

    try:
        resp = requests.post(
            "https://api.openai.com/v1/images/generations",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model_name,
                "prompt": prompt,
                "size": "1024x1024",
                "response_format": "b64_json",
            },
            timeout=60,
        )
    except requests.Timeout as exc:
        raise AIServiceError("Image generation timed out while waiting for OpenAI.") from exc
    except requests.RequestException as exc:
        safe = _sanitize_error_text(str(exc), api_key)
        raise AIServiceError(f"Could not connect to OpenAI image service ({safe[:160]}).") from exc

    if resp.status_code != 200:
        err_msg = ""
        try:
            err_msg = str(((resp.json().get("error") or {}).get("message")) or "")
        except ValueError:
            err_msg = ""
        safe = _sanitize_error_text(err_msg, api_key)
        if resp.status_code in (401, 403):
            raise AIServiceError("Your OpenAI API key appears invalid or lacks image permissions.")
        if resp.status_code == 429:
            raise AIServiceError("OpenAI image quota or rate limit was exceeded. Check your plan/billing.")
        raise AIServiceError(
            f"OpenAI image generation failed ({safe[:180]})." if safe else f"OpenAI returned HTTP {resp.status_code}."
        )

    data = resp.json().get("data") or []
    b64 = (data[0].get("b64_json") if data else None) or ""
    if not b64:
        raise AIServiceError("OpenAI did not return generated image data.")
    raw_bytes = base64.b64decode(b64)
    mime = _sniff_generated_image_mime(raw_bytes, "image/png") or "image/png"
    revised_prompt = (data[0].get("revised_prompt") if data else None) or None
    return raw_bytes, mime, revised_prompt, model_name


def generate_ai_image(prompt: str) -> tuple[bytes, str, str | None, str]:
    """Generate an image from text prompt using the configured AI provider.

    Returns (image_bytes, mime_type, caption_text, model_used).
    Raises AIConfigurationError when no image-capable AI provider key is configured.
    Raises AIServiceError with friendly messages on quota, safety, or HTTP errors.
    """
    clean_prompt = (prompt or "").strip()
    if not clean_prompt:
        raise AIServiceError("Please enter a description of the image you want to generate.")
    if len(clean_prompt) > 1000:
        raise AIServiceError("Image description must be 1000 characters or fewer.")

    provider = (current_app.config.get("AI_PROVIDER") or os.environ.get("AI_PROVIDER", "")).strip().lower()
    has_gemini = bool(_get_gemini_api_key())
    has_openai = bool((current_app.config.get("OPENAI_API_KEY") or os.environ.get("OPENAI_API_KEY", "")).strip())

    if provider == "openai" and has_openai:
        return _generate_image_via_openai(clean_prompt)
    if has_gemini:
        return _generate_image_via_gemini(clean_prompt)
    if has_openai:
        return _generate_image_via_openai(clean_prompt)

    raise AIConfigurationError(
        "AI image generation requires GEMINI_API_KEY or OPENAI_API_KEY configured on the server."
    )
