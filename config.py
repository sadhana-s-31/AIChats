"""Application configuration classes for AI Circle."""

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ENV_FILE_PATH = BASE_DIR / ".env"
load_dotenv(ENV_FILE_PATH, override=True)


def apply_runtime_env_config(flask_app) -> None:
    """Reload project-root .env and sync credential/provider keys into app.config."""
    if ENV_FILE_PATH.is_file():
        load_dotenv(ENV_FILE_PATH, override=True)

    flask_app.config["GEMINI_API_KEY"] = os.environ.get("GEMINI_API_KEY", "").strip()
    flask_app.config["GEMINI_MODEL"] = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    flask_app.config["GEMINI_IMAGE_MODEL"] = os.environ.get(
        "GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image"
    ).strip() or "gemini-2.5-flash-image"
    flask_app.config["OPENAI_API_KEY"] = os.environ.get("OPENAI_API_KEY", "").strip()
    flask_app.config["OPENAI_IMAGE_MODEL"] = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-1").strip() or "gpt-image-1"
    flask_app.config["AI_PROVIDER"] = os.environ.get("AI_PROVIDER", "").strip().lower()
    flask_app.config["VOICE_CLONING_PROVIDER"] = (
        os.environ.get("VOICE_CLONING_PROVIDER", "cartesia").strip().lower() or "cartesia"
    )
    flask_app.config["CARTESIA_API_KEY"] = os.environ.get("CARTESIA_API_KEY", "").strip()
    flask_app.config["CARTESIA_MODEL"] = os.environ.get("CARTESIA_MODEL", "sonic-3.6").strip() or "sonic-3.6"
    flask_app.config["CARTESIA_API_VERSION"] = (
        os.environ.get("CARTESIA_API_VERSION", "2026-08-14").strip() or "2026-08-14"
    )
    flask_app.config["ELEVENLABS_API_KEY"] = os.environ.get("ELEVENLABS_API_KEY", "").strip()


class Config:
    """Base configuration shared across all environments."""

    APP_NAME = "AI Circle"
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-production")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Optional AI provider configuration (loaded from environment / .env)
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
    OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "").strip()
    AI_PROVIDER = os.environ.get("AI_PROVIDER", "").strip().lower()
    GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    GEMINI_IMAGE_MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image").strip() or "gemini-2.5-flash-image"
    OPENAI_MODEL = os.environ.get("OPENAI_MODEL", "gpt-4o-mini").strip()
    OPENAI_IMAGE_MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-1").strip() or "gpt-image-1"

    # Private AI generated image storage (kept outside app/static/)
    IMAGE_UPLOAD_DIR = os.environ.get(
        "IMAGE_UPLOAD_DIR",
        (BASE_DIR / "instance" / "uploads" / "images").as_posix(),
    )

    # Phase 4 voice message storage settings (kept outside app/static/)
    VOICE_UPLOAD_DIR = os.environ.get(
        "VOICE_UPLOAD_DIR",
        (BASE_DIR / "instance" / "uploads" / "voice").as_posix(),
    )
    VOICE_MAX_BYTES = 10 * 1024 * 1024  # 10 MB

    # Custom voice cloning provider & private sample storage (kept outside app/static/)
    VOICE_CLONING_PROVIDER = (
        os.environ.get("VOICE_CLONING_PROVIDER", "cartesia").strip().lower() or "cartesia"
    )
    CARTESIA_API_KEY = os.environ.get("CARTESIA_API_KEY", "").strip()
    CARTESIA_MODEL = os.environ.get("CARTESIA_MODEL", "sonic-3.6").strip() or "sonic-3.6"
    CARTESIA_API_VERSION = (
        os.environ.get("CARTESIA_API_VERSION", "2026-08-14").strip() or "2026-08-14"
    )
    ELEVENLABS_API_KEY = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    CUSTOM_VOICE_UPLOAD_DIR = os.environ.get(
        "CUSTOM_VOICE_UPLOAD_DIR",
        (BASE_DIR / "instance" / "uploads" / "custom_voices").as_posix(),
    )
    CUSTOM_VOICE_MAX_BYTES = 10 * 1024 * 1024  # 10 MB
    ALLOWED_AUDIO_MIME_TYPES = {
        "audio/webm": ".webm",
        "audio/ogg": ".ogg",
        "audio/mp4": ".m4a",
        "audio/mpeg": ".mp3",
        "audio/wav": ".wav",
        "audio/x-wav": ".wav",
        "audio/aac": ".aac",
    }


class DevelopmentConfig(Config):
    """Development configuration using a local SQLite database."""

    DEBUG = True
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        f"sqlite:///{(BASE_DIR / 'instance' / 'ai_circle_dev.db').as_posix()}",
    )


class TestingConfig(Config):
    """Testing configuration using an in-memory SQLite database."""

    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


class ProductionConfig(Config):
    """Production configuration."""

    DEBUG = False
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL")


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
    "default": DevelopmentConfig,
}
