"""Local FastAPI Text-to-Speech server powered by Kyutai's pocket-tts."""

import io
import re
import threading
from contextlib import asynccontextmanager
from pathlib import Path

import numpy as np
import scipy.io.wavfile
import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from pocket_tts import TTSModel, export_model_state

BASE_DIR = Path(__file__).resolve().parent
VOICES_DIR = BASE_DIR / "voices"
CACHE_DIR = VOICES_DIR / "cache"
MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB

PRESET_VOICES = (
    "alba",
    "marius",
    "javert",
    "jean",
    "fantine",
    "cosette",
    "eponine",
    "azelma",
    "anna",
    "vera",
    "charles",
    "paul",
    "george",
    "mary",
    "jane",
    "michael",
    "eve",
)

VOICE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    voice_id: str = Field(default="alba", min_length=1, max_length=64)


def _sanitize_voice_id(raw_id: str | None) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "_", (raw_id or "").strip()).strip("_-")
    if not cleaned or not VOICE_ID_PATTERN.match(cleaned):
        raise HTTPException(
            status_code=400,
            detail="voice_id must use 1–64 letters, numbers, hyphens, or underscores.",
        )
    return cleaned


def _tensor_to_wav_bytes(audio_tensor: torch.Tensor, sample_rate: int) -> bytes:
    """Convert 1D float32/int16 audio tensor to standard 16-bit PCM WAV bytes."""
    arr = audio_tensor.detach().cpu().numpy().squeeze()
    if arr.dtype != np.int16:
        arr = np.clip(arr, -1.0, 1.0)
        arr = (arr * 32767.0).astype(np.int16)
    buf = io.BytesIO()
    scipy.io.wavfile.write(buf, int(sample_rate), arr)
    return buf.getvalue()


def _load_or_build_custom_voice_state(model: TTSModel, voice_id: str) -> dict:
    """Load cached .safetensors embedding or encode a .wav prompt and cache it."""
    cache_path = (CACHE_DIR / f"{voice_id}.safetensors").resolve()
    if cache_path.parent != CACHE_DIR.resolve():
        raise HTTPException(status_code=400, detail="Invalid voice cache path.")

    if cache_path.is_file():
        return model.get_state_for_audio_prompt(cache_path)

    wav_path = (VOICES_DIR / f"{voice_id}.wav").resolve()
    if wav_path.parent != VOICES_DIR.resolve() or not wav_path.is_file():
        raise HTTPException(status_code=404, detail=f"Voice '{voice_id}' was not found.")

    state = model.get_state_for_audio_prompt(wav_path)
    export_model_state(state, cache_path)
    return state


@asynccontextmanager
async def lifespan(fastapi_app: FastAPI):
    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    model = TTSModel.load_model()
    fastapi_app.state.tts_model = model
    fastapi_app.state.model_lock = threading.Lock()
    fastapi_app.state.voice_cache = {}

    # Pre-load default preset voice so the first request responds quickly.
    try:
        fastapi_app.state.voice_cache["alba"] = model.get_state_for_audio_prompt("alba")
    except Exception:
        pass

    yield

    fastapi_app.state.voice_cache.clear()


app = FastAPI(title="AI Circle Local Pocket TTS Server", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_model_and_cache() -> tuple[TTSModel, threading.Lock, dict]:
    model = getattr(app.state, "tts_model", None)
    if model is None:
        raise HTTPException(status_code=503, detail="TTS model is not initialized.")
    return model, app.state.model_lock, app.state.voice_cache


def _list_custom_voice_ids() -> list[str]:
    found = set()
    if VOICES_DIR.is_dir():
        for p in VOICES_DIR.glob("*.wav"):
            if VOICE_ID_PATTERN.match(p.stem):
                found.add(p.stem)
    if CACHE_DIR.is_dir():
        for p in CACHE_DIR.glob("*.safetensors"):
            if VOICE_ID_PATTERN.match(p.stem):
                found.add(p.stem)
    return sorted(found)


@app.get("/api/health")
def health_check():
    model = getattr(app.state, "tts_model", None)
    return {
        "status": "ok" if model is not None else "loading",
        "model_loaded": model is not None,
        "sample_rate": int(model.sample_rate) if model is not None else None,
        "device": str(model.device) if model is not None else None,
        "cloning_supported": bool(getattr(model, "has_custom_weights", False)) if model is not None else False,
    }


@app.get("/api/voices")
def list_voices():
    custom_ids = _list_custom_voice_ids()
    voices = [{"voice_id": vid, "name": vid, "type": "custom"} for vid in custom_ids]
    for vid in PRESET_VOICES:
        if vid not in custom_ids:
            voices.append({"voice_id": vid, "name": vid, "type": "preset"})
    return {
        "voices": voices,
        "default_voice": "alba",
        "cloning_supported": bool(
            getattr(getattr(app.state, "tts_model", None), "has_custom_weights", False)
        ),
    }


@app.post("/api/voices/upload", status_code=201)
async def upload_custom_voice(
    file: UploadFile = File(...),
    voice_id: str | None = Form(default=None),
    name: str | None = Form(default=None),
):
    model, lock, voice_cache = _get_model_and_cache()

    raw_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="WAV file exceeds the 15 MB limit.")
    if len(raw_bytes) < 12 or not raw_bytes.startswith(b"RIFF") or raw_bytes[8:12] != b"WAVE":
        raise HTTPException(status_code=400, detail="Only valid .wav (RIFF/WAVE) audio files are supported.")

    chosen_id = _sanitize_voice_id(voice_id or name or Path(file.filename or "custom_voice").stem)
    if chosen_id in PRESET_VOICES:
        raise HTTPException(status_code=400, detail=f"'{chosen_id}' is a reserved preset voice ID.")

    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    wav_path = (VOICES_DIR / f"{chosen_id}.wav").resolve()
    cache_path = (CACHE_DIR / f"{chosen_id}.safetensors").resolve()
    if wav_path.parent != VOICES_DIR.resolve():
        raise HTTPException(status_code=400, detail="Invalid voice file path.")

    wav_path.write_bytes(raw_bytes)

    try:
        with lock:
            state = model.get_state_for_audio_prompt(wav_path)
            export_model_state(state, cache_path)
            voice_cache[chosen_id] = state
    except ValueError as exc:
        wav_path.unlink(missing_ok=True)
        cache_path.unlink(missing_ok=True)
        err_msg = str(exc)
        status = 403 if "voice cloning" in err_msg.lower() or "huggingface" in err_msg.lower() else 400
        raise HTTPException(status_code=status, detail=err_msg) from exc
    except Exception as exc:
        wav_path.unlink(missing_ok=True)
        cache_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Could not process voice prompt: {exc}") from exc

    return {
        "voice_id": chosen_id,
        "name": chosen_id,
        "type": "custom",
        "cached": True,
    }


@app.post("/api/tts")
def synthesize_tts(req: TTSRequest):
    model, lock, voice_cache = _get_model_and_cache()

    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    voice_id = _sanitize_voice_id(req.voice_id or "alba")

    with lock:
        voice_state = voice_cache.get(voice_id)
        if voice_state is None:
            if voice_id in PRESET_VOICES:
                try:
                    voice_state = model.get_state_for_audio_prompt(voice_id)
                except Exception as exc:
                    raise HTTPException(status_code=502, detail=f"Could not load preset voice '{voice_id}': {exc}") from exc
            else:
                try:
                    voice_state = _load_or_build_custom_voice_state(model, voice_id)
                except ValueError as exc:
                    raise HTTPException(status_code=403, detail=str(exc)) from exc
            voice_cache[voice_id] = voice_state

        try:
            audio_tensor = model.generate_audio(voice_state, text)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Speech generation failed: {exc}") from exc

    wav_bytes = _tensor_to_wav_bytes(audio_tensor, model.sample_rate)
    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={"Cache-Control": "no-store"},
    )


@app.delete("/api/voices/{voice_id}")
def delete_custom_voice(voice_id: str):
    clean_id = _sanitize_voice_id(voice_id)
    if clean_id in PRESET_VOICES:
        raise HTTPException(status_code=400, detail="Built-in preset voices cannot be deleted.")

    _, lock, voice_cache = _get_model_and_cache()
    wav_path = (VOICES_DIR / f"{clean_id}.wav").resolve()
    cache_path = (CACHE_DIR / f"{clean_id}.safetensors").resolve()

    existed = wav_path.is_file() or cache_path.is_file() or (clean_id in voice_cache)
    if not existed:
        raise HTTPException(status_code=404, detail=f"Custom voice '{clean_id}' not found.")

    with lock:
        voice_cache.pop(clean_id, None)
        wav_path.unlink(missing_ok=True)
        cache_path.unlink(missing_ok=True)

    return {"deleted": True, "voice_id": clean_id}
