"""SQLAlchemy model for owner-scoped custom cloned voices."""

import json
import uuid

from app.extensions import db
from app.models.chat import utc_now


class CustomVoice(db.Model):
    """Represents a user-created cloned voice with explicit speaker consent."""

    __tablename__ = "custom_voices"
    __table_args__ = (
        db.CheckConstraint("consent_confirmed = 1", name="ck_custom_voice_consent"),
    )

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(
        db.String(36),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: uuid.uuid4().hex,
    )
    owner_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    name = db.Column(db.String(80), nullable=False)
    provider = db.Column(db.String(32), nullable=False, default="cartesia")
    provider_voice_id = db.Column(db.String(128), nullable=False)
    sample_filename = db.Column(db.String(128), nullable=False)
    sample_mime_type = db.Column(db.String(80), nullable=False)
    sample_size_bytes = db.Column(db.Integer, nullable=False)
    consent_confirmed = db.Column(db.Boolean, nullable=False, default=False)
    consent_confirmed_at = db.Column(db.DateTime, nullable=True)
    supported_languages_json = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    owner = db.relationship(
        "User",
        backref=db.backref("custom_voices", lazy=True, cascade="all, delete-orphan"),
    )

    @property
    def supported_languages(self) -> list[str]:
        """Return parsed list of supported languages for this custom voice."""
        if not self.supported_languages_json:
            return []
        try:
            parsed = json.loads(self.supported_languages_json)
            if isinstance(parsed, list):
                return [str(lang) for lang in parsed if lang]
        except ValueError:
            pass
        return []

    @supported_languages.setter
    def supported_languages(self, languages: list[str] | tuple[str, ...] | None) -> None:
        if not languages:
            self.supported_languages_json = None
        else:
            self.supported_languages_json = json.dumps([str(lang) for lang in languages if lang])

    def to_dict(self) -> dict:
        """Serialize safe custom voice fields without internal IDs, file paths, or provider IDs."""
        return {
            "public_id": self.public_id,
            "name": self.name,
            "provider": self.provider,
            "voice_type": "custom",
            "supported_languages": self.supported_languages,
            "consent_confirmed": bool(self.consent_confirmed),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
