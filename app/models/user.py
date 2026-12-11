"""User model for authentication, identity, and language preferences in AI Circle."""

import uuid
from datetime import datetime, timezone

from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db

AVATAR_COLORS = ("purple", "indigo", "sky", "emerald", "amber")

SUPPORTED_LANGUAGES = (
    "English",
    "Tamil",
    "Hindi",
    "Chinese",
    "Korean",
    "Japanese",
    "Spanish",
    "French",
    "German",
    "Arabic",
    "Portuguese",
    "Italian",
    "Russian",
    "Indonesian",
    "Malay",
    "Telugu",
    "Malayalam",
    "Bengali",
)


def normalize_language(language: str | None) -> str | None:
    """Return canonical supported language name (case-insensitive), or None if invalid."""
    raw = (language or "").strip()
    if not raw:
        return None
    lookup = {lang.lower(): lang for lang in SUPPORTED_LANGUAGES}
    return lookup.get(raw.lower())


def _utc_now() -> datetime:
    """Return a timezone-naive UTC timestamp."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    """Represents a registered AI Circle user."""

    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(
        db.String(32),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: uuid.uuid4().hex,
    )
    username = db.Column(db.String(40), unique=True, nullable=False, index=True)
    nickname = db.Column(db.String(60), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    avatar_color = db.Column(db.String(20), nullable=False, default="purple")
    preferred_language = db.Column(db.String(32), nullable=False, default="English")
    auto_translate = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=_utc_now)

    def set_password(self, password: str) -> None:
        """Hash and store the user's password securely."""
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        """Verify a plaintext password against the stored hash."""
        return check_password_hash(self.password_hash, password)

    @property
    def display_name(self) -> str:
        """Return the preferred nickname if set, otherwise username."""
        return (self.nickname or "").strip() or self.username

    @property
    def initials(self) -> str:
        """Return 1-2 uppercase avatar initials."""
        parts = [p for p in self.display_name.split() if p]
        if len(parts) >= 2:
            return (parts[0][0] + parts[1][0]).upper()
        return self.display_name[:2].upper() if len(self.display_name) > 1 else self.display_name[:1].upper()

    def to_public_dict(self) -> dict:
        """Return safe public user fields without internal DB IDs or secrets."""
        return {
            "public_id": self.public_id,
            "username": self.username,
            "nickname": self.nickname,
            "display_name": self.display_name,
            "initials": self.initials,
            "avatar_color": self.avatar_color,
            "preferred_language": self.preferred_language or "English",
            "auto_translate": bool(self.auto_translate),
        }
