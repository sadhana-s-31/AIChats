"""Database models package and safe SQLite schema evolution helpers."""

from sqlalchemy import text

from app.extensions import db
from app.models.chat import (
    Conversation,
    ConversationFolder,
    ConversationFolderItem,
    ConversationParticipant,
    ConversationPreference,
    ImageAnnotation,
    ImageArchive,
    ImageAttachment,
    ImageCollection,
    ImageCollectionItem,
    ImageFavorite,
    ImageTag,
    ImageTagItem,
    Message,
    MessageTranslation,
    SavedMessage,
    VoiceAttachment,
)
from app.models.user import User
from app.models.voice import CustomVoice


def ensure_phase1_schema() -> None:
    """Create missing tables and safely add new columns to existing SQLite tables."""
    db.create_all()

    if db.engine.dialect.name != "sqlite":
        return

    migrations = {
        "users": {
            "preferred_language": "VARCHAR(32) NOT NULL DEFAULT 'English'",
            "auto_translate": "BOOLEAN NOT NULL DEFAULT 1",
        },
        "conversations": {
            "owner_id": "INTEGER REFERENCES users(id) ON DELETE SET NULL",
            "guest_session_id": "VARCHAR(64)",
            "share_token": "VARCHAR(64)",
            "share_mode": "VARCHAR(20)",
            "share_enabled": "BOOLEAN NOT NULL DEFAULT 0",
            "system_instructions": "TEXT",
        },
        "messages": {
            "sender_id": "INTEGER REFERENCES users(id) ON DELETE SET NULL",
            "sender_name": "VARCHAR(80)",
            "is_edited": "BOOLEAN NOT NULL DEFAULT 0",
            "updated_at": "DATETIME",
        },
        "image_attachments": {
            "sha256_hash": "VARCHAR(64)",
            "perceptual_hash": "VARCHAR(32)",
        },
        "conversation_preferences": {
            "is_archived": "BOOLEAN NOT NULL DEFAULT 0",
            "archived_at": "DATETIME",
            "is_trashed": "BOOLEAN NOT NULL DEFAULT 0",
            "trashed_at": "DATETIME",
        },
    }

    with db.engine.begin() as conn:
        for table_name, columns in migrations.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
            }
            for col_name, col_def in columns.items():
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))

        conn.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS ix_conversations_share_token "
                "ON conversations (share_token)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_conversations_owner_id "
                "ON conversations (owner_id)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_conversations_guest_session_id "
                "ON conversations (guest_session_id)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_messages_sender_id "
                "ON messages (sender_id)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_image_attachments_sha256_hash "
                "ON image_attachments (sha256_hash)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_image_attachments_perceptual_hash "
                "ON image_attachments (perceptual_hash)"
            )
        )


__all__ = [
    "db",
    "User",
    "Conversation",
    "ConversationFolder",
    "ConversationFolderItem",
    "ConversationParticipant",
    "ConversationPreference",
    "Message",
    "MessageTranslation",
    "SavedMessage",
    "VoiceAttachment",
    "ImageAttachment",
    "ImageAnnotation",
    "ImageArchive",
    "ImageFavorite",
    "ImageCollection",
    "ImageCollectionItem",
    "ImageTag",
    "ImageTagItem",
    "CustomVoice",
    "ensure_phase1_schema",
]
