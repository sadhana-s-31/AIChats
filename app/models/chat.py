"""SQLAlchemy models for conversations, sharing, participants, messages, translations, and voice."""

import hashlib
import secrets
from datetime import datetime, timezone

from flask import current_app

from app.extensions import db

DEFAULT_ALLOWED_AUDIO_MIME_TYPES = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mp4": ".m4a",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/aac": ".aac",
}


def normalize_audio_mime_type(mime_type: str | None) -> str:
    """Strip codec parameters and normalize an audio MIME type string."""
    raw = (mime_type or "").split(";", 1)[0].strip().lower()
    return raw


def generate_voice_storage_filename(mime_type: str | None) -> str | None:
    """Validate an audio MIME type and generate a random server-side filename."""
    clean_mime = normalize_audio_mime_type(mime_type)
    allowed = (
        current_app.config.get("ALLOWED_AUDIO_MIME_TYPES", DEFAULT_ALLOWED_AUDIO_MIME_TYPES)
        if current_app
        else DEFAULT_ALLOWED_AUDIO_MIME_TYPES
    )
    ext = allowed.get(clean_mime)
    if not ext:
        return None
    return f"{secrets.token_urlsafe(24)}{ext}"


def compute_content_hash(content: str) -> str:
    """Return a stable SHA-256 hex digest for cache invalidation on message edits."""
    return hashlib.sha256((content or "").encode("utf-8")).hexdigest()


def utc_now() -> datetime:
    """Return a timezone-naive UTC timestamp for SQLite compatibility."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def format_relative_activity(timestamp: datetime | None) -> str:
    """Format a UTC datetime into a compact sidebar activity label."""
    if not timestamp:
        return ""
    delta = utc_now() - timestamp
    seconds = max(0, int(delta.total_seconds()))
    if seconds < 60:
        return "Now"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes}m"
    hours = minutes // 60
    if hours < 24:
        return f"{hours}h"
    days = hours // 24
    return f"{days}d"


class Conversation(db.Model):
    """Represents a private, collaborative, or read-only shared chat thread."""

    __tablename__ = "conversations"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(160), nullable=False, default="New Chat")
    model = db.Column(db.String(80), nullable=False, default="AI Model")
    owner_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    share_token = db.Column(db.String(64), unique=True, nullable=True, index=True)
    share_mode = db.Column(db.String(20), nullable=True)  # "read_only" | "collaborative" | None
    share_enabled = db.Column(db.Boolean, nullable=False, default=False)
    system_instructions = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    owner = db.relationship("User", foreign_keys=[owner_id])
    participants = db.relationship(
        "ConversationParticipant",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="ConversationParticipant.joined_at.asc()",
        lazy="select",
    )
    messages = db.relationship(
        "Message",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.created_at.asc(), Message.id.asc()",
        lazy="select",
    )

    def to_dict(
        self,
        include_messages: bool = False,
        include_participants: bool = False,
        viewer_user=None,
        viewer_guest_id: str | None = None,
        access: dict | None = None,
        translations_by_msg_id: dict | None = None,
    ) -> dict:
        """Serialize conversation metadata, sharing state, participants, and messages."""
        active_participants = [
            p.to_dict() for p in self.participants if p.status == "active"
        ]
        if self.owner and not any(
            p.get("public_id") == self.owner.public_id for p in active_participants
        ):
            owner_entry = self.owner.to_public_dict()
            owner_entry["role"] = "owner"
            owner_entry["status"] = "active"
            active_participants.insert(0, owner_entry)

        can_manage_share = bool(access and access.get("can_manage_share"))
        is_owner = (
            bool(viewer_user and self.owner_id == viewer_user.id)
            or bool(viewer_guest_id and self.guest_session_id == viewer_guest_id and self.owner_id is None)
            or bool(access and (access.get("access_role") in ("owner", "guest_owner") or access.get("is_owner") or access.get("can_manage_instructions")))
        )
        data = {
            "id": self.id,
            "title": self.title,
            "model": self.model,
            "share_enabled": bool(self.share_enabled),
            "share_mode": self.share_mode if self.share_enabled else None,
            "share_token": self.share_token if (self.share_enabled and can_manage_share) else None,
            "is_shared": bool(self.share_enabled or len(active_participants) > 1),
            "access_role": access.get("access_role") if access else None,
            "can_send": bool(access.get("can_send")) if access else False,
            "can_edit_own": bool(access.get("can_edit_own")) if access else False,
            "can_manage_share": can_manage_share,
            "can_rename": bool(access.get("can_rename")) if access else False,
            "can_manage_instructions": is_owner,
            "system_instructions": self.system_instructions or "",
            "has_system_instructions": bool(self.system_instructions and self.system_instructions.strip()),
            "participant_count": len(active_participants),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "last_activity": format_relative_activity(self.updated_at),
        }
        if include_participants:
            data["participants"] = active_participants
        if include_messages:
            t_map = translations_by_msg_id or {}
            data["messages"] = [
                msg.to_dict(
                    viewer_user=viewer_user,
                    viewer_guest_id=viewer_guest_id,
                    cached_translation=t_map.get(msg.id),
                )
                for msg in self.messages
            ]
        return data


class ConversationParticipant(db.Model):
    """Tracks participants and their access status in a shared conversation."""

    __tablename__ = "conversation_participants"
    __table_args__ = (
        db.UniqueConstraint("conversation_id", "user_id", name="uq_conv_participant"),
    )

    id = db.Column(db.Integer, primary_key=True)
    conversation_id = db.Column(
        db.Integer,
        db.ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = db.Column(db.String(20), nullable=False, default="collaborator")  # "owner" | "collaborator"
    status = db.Column(db.String(20), nullable=False, default="active")  # "active" | "revoked"
    joined_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    conversation = db.relationship("Conversation", back_populates="participants")
    user = db.relationship("User")

    def to_dict(self) -> dict:
        """Serialize participant profile and role without exposing internal user IDs."""
        profile = self.user.to_public_dict() if self.user else {
            "public_id": None,
            "username": "Member",
            "nickname": None,
            "display_name": "Member",
            "initials": "M",
            "avatar_color": "indigo",
        }
        profile["role"] = self.role
        profile["status"] = self.status
        profile["joined_at"] = self.joined_at.isoformat() if self.joined_at else None
        return profile


class Message(db.Model):
    """Represents a single user or AI message inside a conversation."""

    __tablename__ = "messages"

    id = db.Column(db.Integer, primary_key=True)
    conversation_id = db.Column(
        db.Integer,
        db.ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    sender_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    sender_name = db.Column(db.String(80), nullable=True)
    role = db.Column(db.String(20), nullable=False)  # "user" | "assistant"
    content = db.Column(db.Text, nullable=False)
    model = db.Column(db.String(80), nullable=True)
    is_edited = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=True)

    conversation = db.relationship("Conversation", back_populates="messages")
    sender = db.relationship("User", foreign_keys=[sender_id])
    translations = db.relationship(
        "MessageTranslation",
        back_populates="message",
        cascade="all, delete-orphan",
        lazy="select",
    )
    voice_attachment = db.relationship(
        "VoiceAttachment",
        back_populates="message",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="select",
    )
    image_attachment = db.relationship(
        "ImageAttachment",
        back_populates="message",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(
        self,
        viewer_user=None,
        viewer_guest_id: str | None = None,
        cached_translation=None,
    ) -> dict:
        """Serialize message fields and ownership editability for the viewer."""
        sender_info = None
        if self.role == "user":
            if self.sender:
                sender_info = self.sender.to_public_dict()
            else:
                name = (self.sender_name or "Guest User").strip()
                sender_info = {
                    "public_id": None,
                    "username": name,
                    "nickname": None,
                    "display_name": name,
                    "initials": name[:2].upper() if len(name) > 1 else name[:1].upper(),
                    "avatar_color": "indigo",
                }

        can_edit = False
        if self.role == "user":
            if viewer_user and self.sender_id == viewer_user.id:
                can_edit = True
            elif (
                not viewer_user
                and self.sender_id is None
                and self.conversation
                and self.conversation.owner_id is None
                and (
                    self.conversation.guest_session_id is None
                    or self.conversation.guest_session_id == viewer_guest_id
                )
            ):
                can_edit = True

        translation_data = None
        if (
            cached_translation is not None
            and cached_translation.content_hash == compute_content_hash(self.content)
        ):
            translation_data = cached_translation.to_dict()

        return {
            "id": self.id,
            "conversation_id": self.conversation_id,
            "role": self.role,
            "content": self.content,
            "model": self.model,
            "is_edited": bool(self.is_edited),
            "sender": sender_info,
            "can_edit": can_edit,
            "translation": translation_data,
            "voice_attachment": self.voice_attachment.to_dict() if self.voice_attachment else None,
            "image_attachment": self.image_attachment.to_dict() if self.image_attachment else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class MessageTranslation(db.Model):
    """Persistent translation cache keyed by message, target language, and content hash."""

    __tablename__ = "message_translations"
    __table_args__ = (
        db.UniqueConstraint("message_id", "target_language", name="uq_msg_translation_lang"),
    )

    id = db.Column(db.Integer, primary_key=True)
    message_id = db.Column(
        db.Integer,
        db.ForeignKey("messages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    target_language = db.Column(db.String(32), nullable=False)
    source_language = db.Column(db.String(32), nullable=True)
    translated_content = db.Column(db.Text, nullable=False)
    content_hash = db.Column(db.String(64), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    message = db.relationship("Message", back_populates="translations")

    def to_dict(self) -> dict:
        """Serialize cached translation metadata."""
        return {
            "target_language": self.target_language,
            "source_language": self.source_language,
            "translated_content": self.translated_content,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class VoiceAttachment(db.Model):
    """Metadata for a stored voice message audio file (stored outside app/static/)."""

    __tablename__ = "voice_attachments"

    id = db.Column(db.Integer, primary_key=True)
    message_id = db.Column(
        db.Integer,
        db.ForeignKey("messages.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    token = db.Column(
        db.String(64),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: secrets.token_urlsafe(24),
    )
    storage_filename = db.Column(db.String(128), nullable=False)
    mime_type = db.Column(db.String(80), nullable=False)
    size_bytes = db.Column(db.Integer, nullable=False)
    duration_seconds = db.Column(db.Float, nullable=True)
    transcript = db.Column(db.Text, nullable=True)
    transcript_language = db.Column(db.String(32), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    message = db.relationship("Message", back_populates="voice_attachment")

    def to_dict(self) -> dict:
        """Serialize safe voice metadata without exposing internal paths or DB IDs."""
        return {
            "token": self.token,
            "mime_type": self.mime_type,
            "size_bytes": self.size_bytes,
            "duration_seconds": self.duration_seconds,
            "transcript": self.transcript,
            "transcript_language": self.transcript_language,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ImageAttachment(db.Model):
    """Metadata for a stored AI-generated image file (stored privately outside app/static/)."""

    __tablename__ = "image_attachments"

    id = db.Column(db.Integer, primary_key=True)
    message_id = db.Column(
        db.Integer,
        db.ForeignKey("messages.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    token = db.Column(
        db.String(64),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: secrets.token_urlsafe(24),
    )
    storage_filename = db.Column(db.String(128), nullable=False)
    mime_type = db.Column(db.String(80), nullable=False)
    size_bytes = db.Column(db.Integer, nullable=False)
    sha256_hash = db.Column(db.String(64), nullable=True, index=True)
    perceptual_hash = db.Column(db.String(32), nullable=True, index=True)
    prompt = db.Column(db.Text, nullable=False)
    model_used = db.Column(db.String(80), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    message = db.relationship("Message", back_populates="image_attachment")
    favorites = db.relationship(
        "ImageFavorite",
        back_populates="image",
        cascade="all, delete-orphan",
        lazy="select",
    )
    collection_items = db.relationship(
        "ImageCollectionItem",
        back_populates="image",
        cascade="all, delete-orphan",
        lazy="select",
    )
    annotations = db.relationship(
        "ImageAnnotation",
        back_populates="image",
        cascade="all, delete-orphan",
        lazy="select",
    )
    archives = db.relationship(
        "ImageArchive",
        back_populates="image",
        cascade="all, delete-orphan",
        lazy="select",
    )
    tag_items = db.relationship(
        "ImageTagItem",
        back_populates="image",
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(self) -> dict:
        """Serialize safe generated-image metadata without exposing internal paths or DB IDs."""
        return {
            "token": self.token,
            "mime_type": self.mime_type,
            "size_bytes": self.size_bytes,
            "prompt": self.prompt,
            "model_used": self.model_used,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ImageFavorite(db.Model):
    """Per-user (or guest-session) favorite marker on an ImageAttachment."""

    __tablename__ = "image_favorites"
    __table_args__ = (
        db.UniqueConstraint("image_id", "user_id", name="uq_image_favorite_user"),
        db.UniqueConstraint("image_id", "guest_session_id", name="uq_image_favorite_guest"),
    )

    id = db.Column(db.Integer, primary_key=True)
    image_id = db.Column(
        db.Integer,
        db.ForeignKey("image_attachments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    image = db.relationship("ImageAttachment", back_populates="favorites")
    user = db.relationship("User")


class ImageCollection(db.Model):
    """User-owned named collection for organizing Library generated images."""

    __tablename__ = "image_collections"

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(
        db.String(32),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: secrets.token_urlsafe(12),
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    name = db.Column(db.String(80), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    user = db.relationship("User")
    items = db.relationship(
        "ImageCollectionItem",
        back_populates="collection",
        cascade="all, delete-orphan",
        lazy="select",
    )


class ImageCollectionItem(db.Model):
    """Join table linking an ImageCollection to an ImageAttachment without copying files."""

    __tablename__ = "image_collection_items"
    __table_args__ = (
        db.UniqueConstraint("collection_id", "image_id", name="uq_collection_image"),
    )

    id = db.Column(db.Integer, primary_key=True)
    collection_id = db.Column(
        db.Integer,
        db.ForeignKey("image_collections.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    image_id = db.Column(
        db.Integer,
        db.ForeignKey("image_attachments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    collection = db.relationship("ImageCollection", back_populates="items")
    image = db.relationship("ImageAttachment", back_populates="collection_items")


class ImageAnnotation(db.Model):
    """Per-user (or guest-session) private custom title and personal note on an ImageAttachment."""

    __tablename__ = "image_annotations"
    __table_args__ = (
        db.UniqueConstraint("image_id", "user_id", name="uq_image_annotation_user"),
        db.UniqueConstraint(
            "image_id", "guest_session_id", name="uq_image_annotation_guest"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    image_id = db.Column(
        db.Integer,
        db.ForeignKey("image_attachments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    custom_title = db.Column(db.String(120), nullable=True)
    personal_note = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    image = db.relationship("ImageAttachment", back_populates="annotations")
    user = db.relationship("User")


class ImageArchive(db.Model):
    """Per-user (or guest-session) private archive marker on an ImageAttachment."""

    __tablename__ = "image_archives"
    __table_args__ = (
        db.UniqueConstraint("image_id", "user_id", name="uq_image_archive_user"),
        db.UniqueConstraint(
            "image_id", "guest_session_id", name="uq_image_archive_guest"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    image_id = db.Column(
        db.Integer,
        db.ForeignKey("image_attachments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    image = db.relationship("ImageAttachment", back_populates="archives")
    user = db.relationship("User")


class ImageTag(db.Model):
    """User-owned private tag definition for organizing generated Library images."""

    __tablename__ = "image_tags"
    __table_args__ = (
        db.UniqueConstraint("user_id", "normalized_name", name="uq_image_tag_user_name"),
        db.UniqueConstraint(
            "guest_session_id", "normalized_name", name="uq_image_tag_guest_name"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(
        db.String(32),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: secrets.token_urlsafe(12),
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    name = db.Column(db.String(40), nullable=False)
    normalized_name = db.Column(db.String(40), nullable=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    user = db.relationship("User")
    items = db.relationship(
        "ImageTagItem",
        back_populates="tag",
        cascade="all, delete-orphan",
        lazy="select",
    )


class ImageTagItem(db.Model):
    """Join table linking a private ImageTag to an ImageAttachment."""

    __tablename__ = "image_tag_items"
    __table_args__ = (
        db.UniqueConstraint("tag_id", "image_id", name="uq_tag_image"),
    )

    id = db.Column(db.Integer, primary_key=True)
    tag_id = db.Column(
        db.Integer,
        db.ForeignKey("image_tags.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    image_id = db.Column(
        db.Integer,
        db.ForeignKey("image_attachments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    tag = db.relationship("ImageTag", back_populates="items")
    image = db.relationship("ImageAttachment", back_populates="tag_items")


class ConversationPreference(db.Model):
    """Per-user (or guest-session) private pin and favorite status for a conversation."""

    __tablename__ = "conversation_preferences"
    __table_args__ = (
        db.UniqueConstraint("conversation_id", "user_id", name="uq_conv_pref_user"),
        db.UniqueConstraint(
            "conversation_id", "guest_session_id", name="uq_conv_pref_guest"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    conversation_id = db.Column(
        db.Integer,
        db.ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    is_pinned = db.Column(db.Boolean, nullable=False, default=False)
    pinned_at = db.Column(db.DateTime, nullable=True)
    is_favorite = db.Column(db.Boolean, nullable=False, default=False)
    is_archived = db.Column(db.Boolean, nullable=False, default=False)
    archived_at = db.Column(db.DateTime, nullable=True)
    is_trashed = db.Column(db.Boolean, nullable=False, default=False)
    trashed_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    conversation = db.relationship("Conversation")
    user = db.relationship("User")


class ConversationFolder(db.Model):
    """Personal sidebar folder owned by a user or guest session."""

    __tablename__ = "conversation_folders"
    __table_args__ = (
        db.UniqueConstraint("user_id", "normalized_name", name="uq_conv_folder_user_name"),
        db.UniqueConstraint(
            "guest_session_id", "normalized_name", name="uq_conv_folder_guest_name"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(
        db.String(32),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: secrets.token_urlsafe(12),
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    name = db.Column(db.String(60), nullable=False)
    normalized_name = db.Column(db.String(60), nullable=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    user = db.relationship("User")
    items = db.relationship(
        "ConversationFolderItem",
        back_populates="folder",
        cascade="all, delete-orphan",
        lazy="select",
    )


class ConversationFolderItem(db.Model):
    """Assigns a conversation to at most one personal folder per user or guest session."""

    __tablename__ = "conversation_folder_items"
    __table_args__ = (
        db.UniqueConstraint("conversation_id", "user_id", name="uq_conv_folder_item_user"),
        db.UniqueConstraint(
            "conversation_id", "guest_session_id", name="uq_conv_folder_item_guest"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    folder_id = db.Column(
        db.Integer,
        db.ForeignKey("conversation_folders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    conversation_id = db.Column(
        db.Integer,
        db.ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    folder = db.relationship("ConversationFolder", back_populates="items")
    conversation = db.relationship("Conversation")
    user = db.relationship("User")


class SavedMessage(db.Model):
    """Per-user (or guest-session) private bookmark of a message with optional personal note."""

    __tablename__ = "saved_messages"
    __table_args__ = (
        db.UniqueConstraint("message_id", "user_id", name="uq_saved_msg_user"),
        db.UniqueConstraint(
            "message_id", "guest_session_id", name="uq_saved_msg_guest"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    message_id = db.Column(
        db.Integer,
        db.ForeignKey("messages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    guest_session_id = db.Column(db.String(64), nullable=True, index=True)
    note = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    message = db.relationship(
        "Message",
        backref=db.backref("saved_records", cascade="all, delete-orphan", lazy="select"),
    )
    user = db.relationship("User")

    def to_dict(self, viewer_user=None, viewer_guest_id: str | None = None) -> dict:
        """Serialize saved message, personal note, and referenced conversation context."""
        msg = self.message
        conv = msg.conversation if msg else None

        can_open = False
        conv_title = "[Deleted or Inaccessible Conversation]"
        conv_id = None
        if conv:
            conv_id = conv.id
            if viewer_user and conv.owner_id == viewer_user.id:
                can_open = True
            elif viewer_guest_id and conv.guest_session_id == viewer_guest_id and conv.owner_id is None:
                can_open = True
            elif conv.share_enabled and conv.share_token:
                can_open = True
            elif viewer_user and any(
                p.user_id == viewer_user.id and p.status == "active" for p in conv.participants
            ):
                can_open = True

            if can_open:
                conv_title = conv.title

        return {
            "id": self.id,
            "message_id": self.message_id,
            "role": msg.role if msg else "assistant",
            "content": msg.content if msg else "",
            "model": msg.model if msg else None,
            "message_created_at": msg.created_at.isoformat() if msg and msg.created_at else None,
            "conversation_id": conv_id,
            "conversation_title": conv_title,
            "can_open": can_open,
            "note": self.note or "",
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
