"""Conversation, message, and sharing permission services for AI Circle."""

import csv
import hashlib
import io
import json
import math
import re
import secrets
import struct
import zipfile
from pathlib import Path

from flask import current_app, url_for
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError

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
    compute_content_hash,
    format_relative_activity,
    generate_voice_storage_filename,
    normalize_audio_mime_type,
    utc_now,
)
from app.models.user import User
from app.services.ai_service import is_non_translatable_text, translate_message_text

VALID_SHARE_MODES = ("read_only", "collaborative")


def derive_conversation_title(content: str, max_length: int = 48) -> str:
    """Create a concise conversation title from the first user message."""
    cleaned = " ".join(content.strip().split())
    if not cleaned:
        return "New Chat"
    if len(cleaned) <= max_length:
        return cleaned
    return f"{cleaned[: max_length - 3].rstrip()}..."


def _authorized_conversations_query(
    user: User | None = None,
    guest_id: str | None = None,
):
    """Build SQLAlchemy query for conversations owned by or shared with the viewer."""
    if user is not None:
        participant_conv_ids = db.select(ConversationParticipant.conversation_id).where(
            ConversationParticipant.user_id == user.id,
            ConversationParticipant.status == "active",
        )
        return Conversation.query.filter(
            or_(
                Conversation.owner_id == user.id,
                Conversation.id.in_(participant_conv_ids),
            )
        )

    if guest_id:
        return Conversation.query.filter(
            Conversation.owner_id.is_(None),
            or_(
                Conversation.guest_session_id == guest_id,
                Conversation.guest_session_id.is_(None),
            ),
        )

    return Conversation.query.filter(
        Conversation.owner_id.is_(None),
        Conversation.guest_session_id.is_(None),
    )


def list_recent_conversations(
    user: User | None = None,
    guest_id: str | None = None,
    limit: int = 20,
) -> list[Conversation]:
    """Return conversations owned by or shared with the current user/session."""
    query = _authorized_conversations_query(user=user, guest_id=guest_id)
    return (
        query.order_by(Conversation.updated_at.desc(), Conversation.id.desc())
        .limit(limit)
        .all()
    )


def get_conversation(conversation_id: int) -> Conversation | None:
    """Fetch a conversation by primary key."""
    return db.session.get(Conversation, conversation_id)


def get_conversation_by_share_token(share_token: str) -> Conversation | None:
    """Fetch an actively shared conversation by its secure share token."""
    clean_token = (share_token or "").strip()
    if not clean_token:
        return None
    return Conversation.query.filter_by(
        share_token=clean_token, share_enabled=True
    ).first()


def create_conversation(
    title: str = "New Chat",
    model: str = "AI Model",
    owner: User | None = None,
    guest_id: str | None = None,
) -> Conversation:
    """Create and persist a new private conversation."""
    clean_title = (title or "").strip() or "New Chat"
    clean_model = (model or "").strip() or "AI Model"
    now = utc_now()
    conversation = Conversation(
        title=clean_title[:160],
        model=clean_model[:80],
        owner_id=owner.id if owner else None,
        guest_session_id=None if owner else guest_id,
        share_enabled=False,
        share_mode=None,
        share_token=None,
        created_at=now,
        updated_at=now,
    )
    db.session.add(conversation)
    db.session.flush()

    if owner is not None:
        db.session.add(
            ConversationParticipant(
                conversation_id=conversation.id,
                user_id=owner.id,
                role="owner",
                status="active",
                joined_at=now,
            )
        )

    db.session.commit()
    return conversation


def resolve_conversation_access(
    conversation: Conversation,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
    join_collaborator: bool = False,
) -> dict:
    """Resolve effective permissions for viewing, sending, editing, and sharing."""
    denied = {
        "allowed": False,
        "access_role": None,
        "can_send": False,
        "can_edit_own": False,
        "can_manage_share": False,
        "can_rename": False,
        "can_manage_instructions": False,
        "reason": "forbidden",
    }

    # 1. Owner always has full control
    if user is not None and conversation.owner_id == user.id:
        return {
            "allowed": True,
            "access_role": "owner",
            "can_send": True,
            "can_edit_own": True,
            "can_manage_share": True,
            "can_rename": True,
            "can_manage_instructions": True,
            "reason": None,
        }

    # 2. Explicit share-token access (/share/<token> or ?share=<token>)
    if share_token:
        if not conversation.share_enabled or conversation.share_token != share_token:
            return {**denied, "reason": "invalid_share"}

        if user is not None:
            participant = ConversationParticipant.query.filter_by(
                conversation_id=conversation.id, user_id=user.id
            ).first()
            if participant and participant.status == "revoked":
                return {**denied, "reason": "revoked"}

        if conversation.share_mode == "read_only":
            return {
                "allowed": True,
                "access_role": "read_only",
                "can_send": False,
                "can_edit_own": False,
                "can_manage_share": False,
                "can_rename": False,
                "can_manage_instructions": False,
                "reason": None,
            }

        if conversation.share_mode == "collaborative":
            if user is None:
                return {**denied, "reason": "auth_required"}

            participant = ConversationParticipant.query.filter_by(
                conversation_id=conversation.id, user_id=user.id
            ).first()
            if not participant and join_collaborator:
                participant = ConversationParticipant(
                    conversation_id=conversation.id,
                    user_id=user.id,
                    role="collaborator",
                    status="active",
                    joined_at=utc_now(),
                )
                db.session.add(participant)
                db.session.commit()

            if participant and participant.status == "active":
                return {
                    "allowed": True,
                    "access_role": "collaborator",
                    "can_send": True,
                    "can_edit_own": True,
                    "can_manage_share": False,
                    "can_rename": False,
                    "can_manage_instructions": False,
                    "reason": None,
                }
            return {**denied, "reason": "forbidden"}

        return {**denied, "reason": "invalid_share"}

    # 3. Direct access for existing logged-in participants
    if user is not None:
        participant = ConversationParticipant.query.filter_by(
            conversation_id=conversation.id, user_id=user.id
        ).first()
        if participant:
            if participant.status == "revoked":
                return {**denied, "reason": "revoked"}
            if participant.status == "active":
                # If owner switched active share mode to read_only, enforce read-only
                if conversation.share_enabled and conversation.share_mode == "read_only":
                    return {
                        "allowed": True,
                        "access_role": "read_only",
                        "can_send": False,
                        "can_edit_own": False,
                        "can_manage_share": False,
                        "can_rename": False,
                        "can_manage_instructions": False,
                        "reason": None,
                    }
                return {
                    "allowed": True,
                    "access_role": "collaborator",
                    "can_send": True,
                    "can_edit_own": True,
                    "can_manage_share": False,
                    "can_rename": False,
                    "can_manage_instructions": False,
                    "reason": None,
                }

        # Allow claiming/viewing legacy pre-auth local conversation if unowned
        if conversation.owner_id is None and conversation.guest_session_id is None:
            return {
                "allowed": True,
                "access_role": "guest_owner",
                "can_send": True,
                "can_edit_own": True,
                "can_manage_share": False,
                "can_rename": True,
                "can_manage_instructions": True,
                "reason": None,
            }
        return denied

    # 4. Guest session access (only for unowned chats belonging to this browser session or legacy local chat)
    if conversation.owner_id is None and (
        conversation.guest_session_id is None
        or (guest_id and conversation.guest_session_id == guest_id)
    ):
        return {
            "allowed": True,
            "access_role": "guest_owner",
            "can_send": True,
            "can_edit_own": True,
            "can_manage_share": False,
            "can_rename": True,
            "can_manage_instructions": True,
            "reason": None,
        }

    return denied


def configure_share_link(conversation: Conversation, mode: str) -> Conversation:
    """Enable sharing or switch mode ('read_only' or 'collaborative') for a conversation."""
    if mode not in VALID_SHARE_MODES:
        raise ValueError("Invalid sharing mode. Choose 'read_only' or 'collaborative'.")

    if not conversation.share_token:
        conversation.share_token = secrets.token_urlsafe(24)

    conversation.share_mode = mode
    conversation.share_enabled = True
    conversation.updated_at = utc_now()
    db.session.commit()
    return conversation


def revoke_share_link(conversation: Conversation) -> Conversation:
    """Invalidate the conversation's share link immediately."""
    conversation.share_enabled = False
    conversation.share_token = None
    conversation.share_mode = None
    conversation.updated_at = utc_now()
    db.session.commit()
    return conversation


def revoke_participant_access(conversation: Conversation, public_id: str) -> bool:
    """Revoke a collaborator's access to a conversation by their public_id."""
    target_user = User.query.filter_by(public_id=public_id).first()
    if not target_user or target_user.id == conversation.owner_id:
        return False

    participant = ConversationParticipant.query.filter_by(
        conversation_id=conversation.id, user_id=target_user.id
    ).first()
    if not participant:
        return False

    participant.status = "revoked"
    conversation.updated_at = utc_now()
    db.session.commit()
    return True


def add_message(
    conversation: Conversation,
    role: str,
    content: str,
    model: str | None = None,
    sender: User | None = None,
    sender_name: str | None = None,
) -> Message:
    """Append a user or assistant message to a conversation and persist it."""
    now = utc_now()
    resolved_sender_name = sender.display_name if sender else sender_name
    message = Message(
        conversation_id=conversation.id,
        sender_id=sender.id if (role == "user" and sender) else None,
        sender_name=resolved_sender_name if role == "user" else None,
        role=role,
        content=content,
        model=model or conversation.model,
        is_edited=False,
        created_at=now,
    )
    db.session.add(message)

    if role == "user" and conversation.title == "New Chat":
        conversation.title = derive_conversation_title(content)

    if model:
        conversation.model = model[:80]

    conversation.updated_at = now
    db.session.commit()
    return message


def get_message(conversation_id: int, message_id: int) -> Message | None:
    """Fetch a message belonging to a specific conversation."""
    return Message.query.filter_by(
        id=message_id, conversation_id=conversation_id
    ).first()


def edit_user_message(message: Message, new_content: str) -> Message:
    """Update the text of a user-owned message, mark it edited, and clear stale translations."""
    now = utc_now()
    message.content = new_content
    message.is_edited = True
    message.updated_at = now
    if message.conversation:
        message.conversation.updated_at = now
    MessageTranslation.query.filter_by(message_id=message.id).delete()
    db.session.commit()
    return message


def is_viewer_own_message(
    message: Message,
    viewer_user: User | None = None,
    viewer_guest_id: str | None = None,
) -> bool:
    """Return True if the viewer authored this message."""
    if message.role != "user":
        return False
    if viewer_user and message.sender_id == viewer_user.id:
        return True
    if (
        not viewer_user
        and message.sender_id is None
        and message.conversation
        and message.conversation.owner_id is None
        and (
            message.conversation.guest_session_id is None
            or message.conversation.guest_session_id == viewer_guest_id
        )
    ):
        return True
    return False


def get_cached_translations_for_conversation(
    conversation: Conversation,
    target_language: str,
    viewer_user: User | None = None,
    viewer_guest_id: str | None = None,
) -> dict[int, MessageTranslation]:
    """Load valid cached translations for a conversation in target_language (no API calls)."""
    if not conversation.messages or not target_language:
        return {}

    msg_ids = [
        m.id
        for m in conversation.messages
        if not is_viewer_own_message(m, viewer_user=viewer_user, viewer_guest_id=viewer_guest_id)
    ]
    if not msg_ids:
        return {}

    entries = MessageTranslation.query.filter(
        MessageTranslation.message_id.in_(msg_ids),
        MessageTranslation.target_language == target_language,
    ).all()

    msg_by_id = {m.id: m for m in conversation.messages}
    valid_map: dict[int, MessageTranslation] = {}
    for entry in entries:
        msg = msg_by_id.get(entry.message_id)
        if msg and entry.content_hash == compute_content_hash(msg.content):
            valid_map[entry.message_id] = entry
    return valid_map


def translate_and_cache_message(message: Message, target_language: str) -> dict:
    """Return cached translation or translate via Gemini and persist in message_translations."""
    current_hash = compute_content_hash(message.content)
    existing = MessageTranslation.query.filter_by(
        message_id=message.id, target_language=target_language
    ).first()

    if existing is not None:
        if existing.content_hash == current_hash:
            return {
                "cached": True,
                "skipped": False,
                "translation": existing.to_dict(),
            }
        db.session.delete(existing)
        db.session.commit()

    if is_non_translatable_text(message.content):
        return {
            "cached": False,
            "skipped": True,
            "reason": "non_translatable",
            "translation": None,
        }

    result = translate_message_text(
        message.content,
        target_language=target_language,
        preserve_markdown=(message.role == "assistant"),
    )
    if result["already_target"] or not result["translated_content"]:
        return {
            "cached": False,
            "skipped": True,
            "reason": "already_target",
            "source_language": result["source_language"],
            "translation": None,
        }

    entry = MessageTranslation(
        message_id=message.id,
        target_language=target_language,
        source_language=result["source_language"],
        translated_content=result["translated_content"],
        content_hash=current_hash,
        created_at=utc_now(),
    )
    db.session.add(entry)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        entry = MessageTranslation.query.filter_by(
            message_id=message.id, target_language=target_language
        ).first()
        if entry is None:
            raise

    return {
        "cached": False,
        "skipped": False,
        "translation": entry.to_dict(),
    }


class VoiceValidationError(ValueError):
    """Raised when an uploaded voice file fails validation or size checks."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def sniff_audio_mime_type(header: bytes, claimed_mime: str | None) -> str | None:
    """Inspect magic bytes to verify audio content matches an allowed audio format."""
    if len(header) < 4:
        return None

    normalized_claimed = normalize_audio_mime_type(claimed_mime)

    detected = None
    if header.startswith(b"\x1a\x45\xdf\xa3"):
        detected = "audio/webm"
    elif header.startswith(b"OggS"):
        detected = "audio/ogg"
    elif header.startswith(b"RIFF") and len(header) >= 12 and header[8:12] == b"WAVE":
        detected = "audio/wav"
    elif len(header) >= 8 and header[4:8] == b"ftyp":
        detected = "audio/mp4"
    elif header.startswith(b"ID3"):
        detected = "audio/mpeg"
    elif header[0] == 0xFF and (header[1] & 0xE0) == 0xE0:
        # MPEG audio / AAC ADTS frame sync
        if normalized_claimed == "audio/aac" or (header[1] & 0xF6) == 0xF0:
            detected = "audio/aac" if normalized_claimed == "audio/aac" else "audio/mpeg"
        else:
            detected = "audio/mpeg"

    if detected is None:
        return None

    allowed = current_app.config.get("ALLOWED_AUDIO_MIME_TYPES", {})
    if detected not in allowed:
        return None

    if normalized_claimed:
        if normalized_claimed not in allowed:
            return None
        # Reject glaring mismatches (e.g., claiming audio/wav for a webm file)
        wav_group = {"audio/wav", "audio/x-wav"}
        mp4_group = {"audio/mp4", "audio/aac"}
        if detected != normalized_claimed and not (
            (detected in wav_group and normalized_claimed in wav_group)
            or (detected in mp4_group and normalized_claimed in mp4_group)
        ):
            return None

    return detected


def read_and_validate_audio_upload(
    file_storage,
    max_bytes: int | None = None,
) -> tuple[bytes, str, str]:
    """Read uploaded audio safely up to max_bytes, verify magic bytes, and build random filename."""
    if file_storage is None:
        raise VoiceValidationError("No audio file was provided.", status_code=400)

    limit = int(
        max_bytes
        if max_bytes is not None
        else current_app.config.get("VOICE_MAX_BYTES", 10 * 1024 * 1024)
    )
    stream = file_storage.stream
    try:
        stream.seek(0)
    except Exception:
        pass

    chunks: list[bytes] = []
    total_bytes = 0
    chunk_size = 64 * 1024
    while True:
        chunk = stream.read(chunk_size)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > limit:
            raise VoiceValidationError(
                f"Audio file exceeds the {limit // (1024 * 1024)} MB limit.",
                status_code=413,
            )
        chunks.append(chunk)

    if total_bytes == 0:
        raise VoiceValidationError("Uploaded audio file is empty.", status_code=400)

    raw_bytes = b"".join(chunks)
    verified_mime = sniff_audio_mime_type(raw_bytes[:64], file_storage.mimetype)
    if not verified_mime:
        raise VoiceValidationError(
            "Unsupported or invalid audio format.",
            status_code=400,
        )

    storage_filename = generate_voice_storage_filename(verified_mime)
    if not storage_filename:
        raise VoiceValidationError("Unsupported audio MIME type.", status_code=400)

    return raw_bytes, verified_mime, storage_filename


def save_voice_message(
    conversation: Conversation,
    file_storage,
    sender: User | None = None,
    sender_name: str | None = None,
    duration_seconds: float | None = None,
    model: str | None = None,
) -> Message:
    """Validate, persist audio outside static/, and create Message + VoiceAttachment."""
    raw_bytes, verified_mime, storage_filename = read_and_validate_audio_upload(file_storage)
    total_bytes = len(raw_bytes)

    upload_root = Path(current_app.config["VOICE_UPLOAD_DIR"]).resolve()
    upload_root.mkdir(parents=True, exist_ok=True)
    target_path = (upload_root / storage_filename).resolve()
    if target_path.parent != upload_root:
        raise VoiceValidationError("Invalid audio storage path.", status_code=400)

    target_path.write_bytes(raw_bytes)

    now = utc_now()
    resolved_sender_name = sender.display_name if sender else sender_name
    message = Message(
        conversation_id=conversation.id,
        sender_id=sender.id if sender else None,
        sender_name=resolved_sender_name,
        role="user",
        content="Voice message",
        model=(model or conversation.model or "AI Model")[:80],
        is_edited=False,
        created_at=now,
    )
    try:
        db.session.add(message)
        db.session.flush()

        attachment = VoiceAttachment(
            message_id=message.id,
            storage_filename=storage_filename,
            mime_type=verified_mime,
            size_bytes=total_bytes,
            duration_seconds=duration_seconds,
            created_at=now,
        )
        db.session.add(attachment)

        if conversation.title == "New Chat":
            conversation.title = "Voice message"
        conversation.updated_at = now
        db.session.commit()
        return message
    except Exception:
        db.session.rollback()
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        raise


def get_voice_attachment_path(
    conversation_id: int, token: str
) -> tuple[VoiceAttachment, Path] | tuple[None, None]:
    """Fetch a VoiceAttachment for conversation_id by token and validate its safe disk path."""
    clean_token = (token or "").strip()
    if not clean_token:
        return None, None

    attachment = (
        VoiceAttachment.query.join(Message, VoiceAttachment.message_id == Message.id)
        .filter(
            VoiceAttachment.token == clean_token,
            Message.conversation_id == conversation_id,
        )
        .first()
    )
    if attachment is None:
        return None, None

    safe_name = Path(attachment.storage_filename).name
    if safe_name != attachment.storage_filename:
        return None, None

    upload_root = Path(current_app.config["VOICE_UPLOAD_DIR"]).resolve()
    file_path = (upload_root / safe_name).resolve()
    if file_path.parent != upload_root or not file_path.is_file():
        return None, None

    return attachment, file_path


def update_voice_transcript(
    attachment: VoiceAttachment,
    transcript: str,
    transcript_language: str | None = None,
) -> VoiceAttachment:
    """Persist transcript fields on VoiceAttachment without modifying Message.content."""
    attachment.transcript = transcript.strip()
    attachment.transcript_language = (transcript_language or "").strip()[:32] or None

    conversation = attachment.message.conversation if attachment.message else None
    if conversation is not None:
        if conversation.title in ("New Chat", "Voice message"):
            conversation.title = derive_conversation_title(attachment.transcript)
        conversation.updated_at = utc_now()

    db.session.commit()
    return attachment


def build_ai_conversation_history(
    conversation: Conversation,
    is_multi_user: bool = False,
) -> list[dict]:
    """Convert conversation turns into Gemini history using voice transcripts when available."""
    history = []
    for m in conversation.messages:
        if m.voice_attachment is not None:
            effective_text = (m.voice_attachment.transcript or "").strip()
            if not effective_text:
                continue
        else:
            effective_text = (m.content or "").strip()
            if not effective_text:
                continue

        if m.role == "user" and is_multi_user and (m.sender or m.sender_name):
            label = m.sender.display_name if m.sender else m.sender_name
            history.append({"role": "user", "content": f"[{label}]: {effective_text}"})
        else:
            history.append({"role": m.role, "content": effective_text})
    return history


IMAGE_MIME_EXTENSIONS = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
}


def save_generated_image_message(
    conversation: Conversation,
    prompt: str,
    image_bytes: bytes,
    mime_type: str,
    caption_text: str | None = None,
    model_used: str | None = None,
) -> Message:
    """Persist AI-generated image outside app/static/ and create assistant Message + ImageAttachment."""
    ext = IMAGE_MIME_EXTENSIONS.get(mime_type)
    if not ext or not image_bytes:
        raise ValueError("Unsupported or empty generated image payload.")

    storage_filename = f"{secrets.token_urlsafe(18)}{ext}"
    upload_root = Path(current_app.config["IMAGE_UPLOAD_DIR"]).resolve()
    upload_root.mkdir(parents=True, exist_ok=True)
    target_path = (upload_root / storage_filename).resolve()
    if target_path.parent != upload_root:
        raise ValueError("Invalid image storage path.")

    target_path.write_bytes(image_bytes)

    now = utc_now()
    clean_prompt = (prompt or "").strip()
    content_text = (caption_text or "").strip() or f"Generated image: {clean_prompt}"

    message = Message(
        conversation_id=conversation.id,
        sender_id=None,
        sender_name=None,
        role="assistant",
        content=content_text,
        model=(model_used or "Gemini Image")[:80],
        is_edited=False,
        created_at=now,
    )
    try:
        db.session.add(message)
        db.session.flush()

        attachment = ImageAttachment(
            message_id=message.id,
            storage_filename=storage_filename,
            mime_type=mime_type,
            size_bytes=len(image_bytes),
            sha256_hash=hashlib.sha256(image_bytes).hexdigest(),
            perceptual_hash=_compute_perceptual_hash_from_bytes(image_bytes),
            prompt=clean_prompt,
            model_used=(model_used or "")[:80] or None,
            created_at=now,
        )
        db.session.add(attachment)

        if conversation.title == "New Chat":
            conversation.title = derive_conversation_title(clean_prompt)
        conversation.updated_at = now
        db.session.commit()
        return message
    except Exception:
        db.session.rollback()
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        raise


def get_image_attachment_path(
    conversation_id: int, token: str
) -> tuple[ImageAttachment, Path] | tuple[None, None]:
    """Fetch an ImageAttachment for conversation_id by token and validate its safe disk path."""
    clean_token = (token or "").strip()
    if not clean_token:
        return None, None

    attachment = (
        ImageAttachment.query.join(Message, ImageAttachment.message_id == Message.id)
        .filter(
            ImageAttachment.token == clean_token,
            Message.conversation_id == conversation_id,
        )
        .first()
    )
    if attachment is None:
        return None, None

    safe_name = Path(attachment.storage_filename).name
    if safe_name != attachment.storage_filename:
        return None, None

    upload_root = Path(current_app.config["IMAGE_UPLOAD_DIR"]).resolve()
    file_path = (upload_root / safe_name).resolve()
    if file_path.parent != upload_root or not file_path.is_file():
        return None, None

    return attachment, file_path


def _get_favorited_image_ids(
    image_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> set[int]:
    """Return the subset of image_ids favorited by the current user/session."""
    if not image_ids:
        return set()
    if user is not None:
        rows = (
            db.session.query(ImageFavorite.image_id)
            .filter(
                ImageFavorite.image_id.in_(image_ids),
                ImageFavorite.user_id == user.id,
            )
            .all()
        )
        return {row[0] for row in rows}
    if guest_id:
        rows = (
            db.session.query(ImageFavorite.image_id)
            .filter(
                ImageFavorite.image_id.in_(image_ids),
                ImageFavorite.user_id.is_(None),
                ImageFavorite.guest_session_id == guest_id,
            )
            .all()
        )
        return {row[0] for row in rows}
    return set()


def _get_collection_map_for_images(
    image_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> dict[int, list[str]]:
    """Map each image_id to the viewer-owned collection public_ids containing it."""
    if not image_ids:
        return {}
    if user is not None:
        owner_filter = ImageCollection.user_id == user.id
    elif guest_id:
        owner_filter = db.and_(
            ImageCollection.user_id.is_(None),
            ImageCollection.guest_session_id == guest_id,
        )
    else:
        return {}

    rows = (
        db.session.query(ImageCollectionItem.image_id, ImageCollection.public_id)
        .join(ImageCollection, ImageCollectionItem.collection_id == ImageCollection.id)
        .filter(ImageCollectionItem.image_id.in_(image_ids), owner_filter)
        .all()
    )
    mapping: dict[int, list[str]] = {}
    for img_id, pub_id in rows:
        mapping.setdefault(img_id, []).append(pub_id)
    return mapping


def _get_annotations_map_for_images(
    image_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> dict[int, dict]:
    """Return viewer-private custom titles and personal notes keyed by image_id."""
    if not image_ids:
        return {}
    if user is not None:
        rows = (
            db.session.query(ImageAnnotation)
            .filter(
                ImageAnnotation.image_id.in_(image_ids),
                ImageAnnotation.user_id == user.id,
            )
            .all()
        )
    elif guest_id:
        rows = (
            db.session.query(ImageAnnotation)
            .filter(
                ImageAnnotation.image_id.in_(image_ids),
                ImageAnnotation.user_id.is_(None),
                ImageAnnotation.guest_session_id == guest_id,
            )
            .all()
        )
    else:
        return {}

    return {
        row.image_id: {
            "custom_title": row.custom_title,
            "personal_note": row.personal_note,
        }
        for row in rows
    }


DEFAULT_LIBRARY_PAGE_SIZE = 20
MAX_LIBRARY_PAGE_SIZE = 100
MAX_IMAGE_CUSTOM_TITLE_LENGTH = 120
MAX_IMAGE_PERSONAL_NOTE_LENGTH = 1000
MAX_IMAGE_TAG_LENGTH = 40
MAX_TAGS_PER_IMAGE = 15
MAX_TAGS_PER_USER = 100


def _viewer_archived_ids_subquery(
    user: User | None = None,
    guest_id: str | None = None,
):
    if user is not None:
        return db.select(ImageArchive.image_id).where(ImageArchive.user_id == user.id)
    if guest_id:
        return db.select(ImageArchive.image_id).where(
            ImageArchive.user_id.is_(None),
            ImageArchive.guest_session_id == guest_id,
        )
    return None


def _get_archived_image_ids(
    image_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> set[int]:
    if not image_ids:
        return set()
    if user is not None:
        rows = (
            db.session.query(ImageArchive.image_id)
            .filter(
                ImageArchive.image_id.in_(image_ids),
                ImageArchive.user_id == user.id,
            )
            .all()
        )
        return {row[0] for row in rows}
    if guest_id:
        rows = (
            db.session.query(ImageArchive.image_id)
            .filter(
                ImageArchive.image_id.in_(image_ids),
                ImageArchive.user_id.is_(None),
                ImageArchive.guest_session_id == guest_id,
            )
            .all()
        )
        return {row[0] for row in rows}
    return set()


def count_viewer_archived_images(
    user: User | None = None,
    guest_id: str | None = None,
) -> int:
    """Count authorized generated images currently archived by the viewer."""
    query = _build_library_images_query(
        user=user,
        guest_id=guest_id,
        archived_mode="archived",
    )
    return 0 if query is None else query.count()


def _owned_tags_query(
    user: User | None = None,
    guest_id: str | None = None,
):
    if user is not None:
        return ImageTag.query.filter(ImageTag.user_id == user.id)
    if guest_id:
        return ImageTag.query.filter(
            ImageTag.user_id.is_(None),
            ImageTag.guest_session_id == guest_id,
        )
    return ImageTag.query.filter(db.literal(False))


def _is_tag_owner(
    tag: ImageTag | None,
    user: User | None = None,
    guest_id: str | None = None,
) -> bool:
    if tag is None:
        return False
    if user is not None:
        return tag.user_id == user.id
    return tag.user_id is None and bool(guest_id) and tag.guest_session_id == guest_id


def _authorized_tag_count(
    tag_id: int,
    user: User | None = None,
    guest_id: str | None = None,
) -> int:
    auth_conv_ids = _authorized_conversations_query(
        user=user, guest_id=guest_id
    ).with_entities(Conversation.id)
    return (
        db.session.query(ImageTagItem.id)
        .join(ImageAttachment, ImageTagItem.image_id == ImageAttachment.id)
        .join(Message, ImageAttachment.message_id == Message.id)
        .filter(
            ImageTagItem.tag_id == tag_id,
            Message.conversation_id.in_(auth_conv_ids),
        )
        .count()
    )


def _serialize_tag(
    tag: ImageTag,
    user: User | None = None,
    guest_id: str | None = None,
) -> dict:
    return {
        "id": tag.public_id,
        "name": tag.name,
        "image_count": _authorized_tag_count(tag.id, user=user, guest_id=guest_id),
        "created_at": tag.created_at.isoformat() if tag.created_at else None,
        "updated_at": tag.updated_at.isoformat() if tag.updated_at else None,
    }


def list_user_tags(
    user: User | None = None,
    guest_id: str | None = None,
) -> list[dict]:
    """List private tags owned by the current viewer ordered alphabetically."""
    tags = _owned_tags_query(user=user, guest_id=guest_id).order_by(
        db.func.lower(ImageTag.name).asc(), ImageTag.id.asc()
    ).all()
    return [_serialize_tag(t, user=user, guest_id=guest_id) for t in tags]


def _get_tags_map_for_images(
    image_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> dict[int, list[dict]]:
    """Map each image_id to the viewer-private tags [{id, name}] attached to it."""
    if not image_ids:
        return {}
    if user is not None:
        owner_filter = ImageTag.user_id == user.id
    elif guest_id:
        owner_filter = db.and_(
            ImageTag.user_id.is_(None),
            ImageTag.guest_session_id == guest_id,
        )
    else:
        return {}

    rows = (
        db.session.query(ImageTagItem.image_id, ImageTag.public_id, ImageTag.name)
        .join(ImageTag, ImageTagItem.tag_id == ImageTag.id)
        .filter(ImageTagItem.image_id.in_(image_ids), owner_filter)
        .order_by(db.func.lower(ImageTag.name).asc(), ImageTag.id.asc())
        .all()
    )
    mapping: dict[int, list[dict]] = {}
    for img_id, pub_id, name in rows:
        mapping.setdefault(img_id, []).append({"id": pub_id, "name": name})
    return mapping


def _build_library_images_query(
    user: User | None = None,
    guest_id: str | None = None,
    prompt_query: str | None = None,
    conversation_id: int | None = None,
    sort_order: str = "newest",
    favorites_only: bool = False,
    collection_id: str | None = None,
    tag_id: str | None = None,
    archived_mode: str = "active",
    month_filter: str | None = None,
):
    """Build the base SQLAlchemy query for authorized Library images and filters."""
    auth_conv_ids = _authorized_conversations_query(
        user=user, guest_id=guest_id
    ).with_entities(Conversation.id)

    query = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(Conversation.id.in_(auth_conv_ids))
    )

    mode = (archived_mode or "active").strip().lower()
    if mode == "archived":
        arch_subq = _viewer_archived_ids_subquery(user=user, guest_id=guest_id)
        if arch_subq is None:
            return None
        query = query.filter(ImageAttachment.id.in_(arch_subq))
    elif mode != "all":
        arch_subq = _viewer_archived_ids_subquery(user=user, guest_id=guest_id)
        if arch_subq is not None:
            query = query.filter(~ImageAttachment.id.in_(arch_subq))

    clean_q = (prompt_query or "").strip()
    if clean_q:
        pattern = f"%{clean_q}%"
        search_clauses = [ImageAttachment.prompt.ilike(pattern)]
        if user is not None:
            ann_match_ids = db.select(ImageAnnotation.image_id).where(
                ImageAnnotation.user_id == user.id,
                or_(
                    ImageAnnotation.custom_title.ilike(pattern),
                    ImageAnnotation.personal_note.ilike(pattern),
                ),
            )
            tag_match_ids = (
                db.select(ImageTagItem.image_id)
                .join(ImageTag, ImageTagItem.tag_id == ImageTag.id)
                .where(ImageTag.user_id == user.id, ImageTag.name.ilike(pattern))
            )
            search_clauses.extend(
                [
                    ImageAttachment.id.in_(ann_match_ids),
                    ImageAttachment.id.in_(tag_match_ids),
                ]
            )
        elif guest_id:
            ann_match_ids = db.select(ImageAnnotation.image_id).where(
                ImageAnnotation.user_id.is_(None),
                ImageAnnotation.guest_session_id == guest_id,
                or_(
                    ImageAnnotation.custom_title.ilike(pattern),
                    ImageAnnotation.personal_note.ilike(pattern),
                ),
            )
            tag_match_ids = (
                db.select(ImageTagItem.image_id)
                .join(ImageTag, ImageTagItem.tag_id == ImageTag.id)
                .where(
                    ImageTag.user_id.is_(None),
                    ImageTag.guest_session_id == guest_id,
                    ImageTag.name.ilike(pattern),
                )
            )
            search_clauses.extend(
                [
                    ImageAttachment.id.in_(ann_match_ids),
                    ImageAttachment.id.in_(tag_match_ids),
                ]
            )
        query = query.filter(or_(*search_clauses))

    if conversation_id is not None:
        query = query.filter(Conversation.id == conversation_id)

    clean_col_id = (collection_id or "").strip()
    if clean_col_id:
        col = _find_owned_collection(clean_col_id, user=user, guest_id=guest_id)
        if col is None:
            return None
        col_img_ids = db.select(ImageCollectionItem.image_id).where(
            ImageCollectionItem.collection_id == col.id
        )
        query = query.filter(ImageAttachment.id.in_(col_img_ids))

    clean_tag_id = (tag_id or "").strip()
    if clean_tag_id:
        tag = _owned_tags_query(user=user, guest_id=guest_id).filter(
            ImageTag.public_id == clean_tag_id
        ).first()
        if tag is None:
            return None
        tag_img_ids = db.select(ImageTagItem.image_id).where(
            ImageTagItem.tag_id == tag.id
        )
        query = query.filter(ImageAttachment.id.in_(tag_img_ids))

    if favorites_only:
        if user is not None:
            fav_img_ids = db.select(ImageFavorite.image_id).where(
                ImageFavorite.user_id == user.id
            )
        elif guest_id:
            fav_img_ids = db.select(ImageFavorite.image_id).where(
                ImageFavorite.user_id.is_(None),
                ImageFavorite.guest_session_id == guest_id,
            )
        else:
            return None
        query = query.filter(ImageAttachment.id.in_(fav_img_ids))

    clean_month = (month_filter or "").strip()
    if clean_month:
        m_match = re.match(r"^(\d{4})-(\d{2})$", clean_month)
        if not m_match:
            return None
        year_val, month_val = int(m_match.group(1)), int(m_match.group(2))
        if not (1 <= month_val <= 12):
            return None
        from datetime import datetime as _dt

        start_dt = _dt(year_val, month_val, 1)
        end_dt = _dt(year_val + 1, 1, 1) if month_val == 12 else _dt(year_val, month_val + 1, 1)
        query = query.filter(
            ImageAttachment.created_at >= start_dt,
            ImageAttachment.created_at < end_dt,
        )

    if (sort_order or "").strip().lower() == "oldest":
        query = query.order_by(ImageAttachment.created_at.asc(), ImageAttachment.id.asc())
    else:
        query = query.order_by(ImageAttachment.created_at.desc(), ImageAttachment.id.desc())

    return query


def list_authorized_image_conversations(
    user: User | None = None,
    guest_id: str | None = None,
) -> list[dict]:
    """Return distinct authorized conversations that have at least one generated image."""
    auth_conv_ids = _authorized_conversations_query(
        user=user, guest_id=guest_id
    ).with_entities(Conversation.id)

    rows = (
        db.session.query(Conversation.id, Conversation.title)
        .join(Message, Message.conversation_id == Conversation.id)
        .join(ImageAttachment, ImageAttachment.message_id == Message.id)
        .filter(Conversation.id.in_(auth_conv_ids))
        .group_by(Conversation.id, Conversation.title, Conversation.updated_at)
        .order_by(Conversation.updated_at.desc(), Conversation.id.desc())
        .all()
    )
    return [
        {"id": conv_id, "title": title or "Untitled Chat"}
        for conv_id, title in rows
    ]


def list_authorized_generated_images_page(
    user: User | None = None,
    guest_id: str | None = None,
    limit: int = DEFAULT_LIBRARY_PAGE_SIZE,
    offset: int = 0,
    prompt_query: str | None = None,
    conversation_id: int | None = None,
    sort_order: str = "newest",
    favorites_only: bool = False,
    collection_id: str | None = None,
    tag_id: str | None = None,
    archived_mode: str = "active",
    month_filter: str | None = None,
) -> dict:
    """Return a paginated slice of authorized generated images plus total/has_more metadata."""
    safe_limit = max(1, min(int(limit or DEFAULT_LIBRARY_PAGE_SIZE), MAX_LIBRARY_PAGE_SIZE))
    safe_offset = max(0, int(offset or 0))

    query = _build_library_images_query(
        user=user,
        guest_id=guest_id,
        prompt_query=prompt_query,
        conversation_id=conversation_id,
        sort_order=sort_order,
        favorites_only=favorites_only,
        collection_id=collection_id,
        tag_id=tag_id,
        archived_mode=archived_mode,
        month_filter=month_filter,
    )
    if query is None:
        return {
            "images": [],
            "total_count": 0,
            "displayed_count": 0,
            "limit": safe_limit,
            "offset": safe_offset,
            "has_more": False,
        }

    total_count = query.count()
    rows = query.offset(safe_offset).limit(safe_limit).all()
    image_ids = [att.id for att, _, _ in rows]
    favorited_ids = _get_favorited_image_ids(image_ids, user=user, guest_id=guest_id)
    archived_ids = _get_archived_image_ids(image_ids, user=user, guest_id=guest_id)
    collection_map = _get_collection_map_for_images(image_ids, user=user, guest_id=guest_id)
    annotation_map = _get_annotations_map_for_images(image_ids, user=user, guest_id=guest_id)
    tags_map = _get_tags_map_for_images(image_ids, user=user, guest_id=guest_id)

    items = []
    for attachment, _message, conversation in rows:
        is_fav = attachment.id in favorited_ids
        is_archived = attachment.id in archived_ids
        ext = IMAGE_MIME_EXTENSIONS.get(attachment.mime_type, ".png")
        ann = annotation_map.get(attachment.id, {})
        custom_title = ann.get("custom_title")
        personal_note = ann.get("personal_note")
        items.append(
            {
                "token": attachment.token,
                "prompt": attachment.prompt,
                "custom_title": custom_title,
                "personal_note": personal_note,
                "display_title": custom_title or attachment.prompt,
                "mime_type": attachment.mime_type,
                "size_bytes": attachment.size_bytes,
                "model_used": attachment.model_used,
                "is_favorite": is_fav,
                "is_archived": is_archived,
                "collection_ids": collection_map.get(attachment.id, []),
                "tags": tags_map.get(attachment.id, []),
                "created_at": attachment.created_at.isoformat() if attachment.created_at else None,
                "created_date_label": (
                    attachment.created_at.strftime("%b %d, %Y")
                    if attachment.created_at
                    else ""
                ),
                "conversation_id": conversation.id,
                "conversation_title": conversation.title or "Untitled Chat",
                "image_url": url_for(
                    "chat.api_serve_generated_image",
                    conversation_id=conversation.id,
                    token=attachment.token,
                ),
                "download_url": url_for(
                    "chat.api_serve_generated_image",
                    conversation_id=conversation.id,
                    token=attachment.token,
                    download=1,
                ),
                "download_filename": f"ai-circle-image-{attachment.token[:8]}{ext}",
                "conversation_url": url_for(
                    "chat.view_conversation",
                    conversation_id=conversation.id,
                ),
            }
        )

    has_more = (safe_offset + len(items)) < total_count
    return {
        "images": items,
        "total_count": total_count,
        "displayed_count": min(total_count, safe_offset + len(items)),
        "limit": safe_limit,
        "offset": safe_offset,
        "has_more": has_more,
    }


def list_authorized_generated_images(
    user: User | None = None,
    guest_id: str | None = None,
    limit: int = 120,
    offset: int = 0,
    prompt_query: str | None = None,
    conversation_id: int | None = None,
    sort_order: str = "newest",
    favorites_only: bool = False,
    collection_id: str | None = None,
    tag_id: str | None = None,
    archived_mode: str = "active",
) -> list[dict]:
    """Return generated images across conversations the viewer is authorized to access."""
    page = list_authorized_generated_images_page(
        user=user,
        guest_id=guest_id,
        limit=limit,
        offset=offset,
        prompt_query=prompt_query,
        conversation_id=conversation_id,
        sort_order=sort_order,
        favorites_only=favorites_only,
        collection_id=collection_id,
        tag_id=tag_id,
        archived_mode=archived_mode,
    )
    return page["images"]


def toggle_image_favorite(
    token: str,
    user: User | None = None,
    guest_id: str | None = None,
    favorite: bool | None = None,
) -> tuple[dict | None, str | None]:
    """Set or toggle per-user/session favorite status for an authorized image."""
    clean_token = (token or "").strip()
    if not clean_token:
        return None, "not_found"

    row = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(ImageAttachment.token == clean_token)
        .first()
    )
    if row is None:
        return None, "not_found"

    attachment, _message, conversation = row
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "forbidden"

    if user is not None:
        existing = ImageFavorite.query.filter_by(
            image_id=attachment.id, user_id=user.id
        ).first()
    elif guest_id:
        existing = ImageFavorite.query.filter_by(
            image_id=attachment.id, user_id=None, guest_session_id=guest_id
        ).first()
    else:
        return None, "forbidden"

    desired = (existing is None) if favorite is None else bool(favorite)
    if desired and existing is None:
        db.session.add(
            ImageFavorite(
                image_id=attachment.id,
                user_id=user.id if user is not None else None,
                guest_session_id=None if user is not None else guest_id,
                created_at=utc_now(),
            )
        )
    elif not desired and existing is not None:
        db.session.delete(existing)

    db.session.commit()
    return {"token": attachment.token, "is_favorite": desired}, None


def _owned_collections_query(
    user: User | None = None,
    guest_id: str | None = None,
):
    """Build SQLAlchemy query for ImageCollection rows owned by the viewer."""
    if user is not None:
        return ImageCollection.query.filter(ImageCollection.user_id == user.id)
    if guest_id:
        return ImageCollection.query.filter(
            ImageCollection.user_id.is_(None),
            ImageCollection.guest_session_id == guest_id,
        )
    return ImageCollection.query.filter(ImageCollection.id == -1)


def _find_owned_collection(
    public_id: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> ImageCollection | None:
    clean_id = (public_id or "").strip()
    if not clean_id:
        return None
    return _owned_collections_query(user=user, guest_id=guest_id).filter(
        ImageCollection.public_id == clean_id
    ).first()


def _is_collection_owner(
    collection: ImageCollection,
    user: User | None = None,
    guest_id: str | None = None,
) -> bool:
    if user is not None:
        return collection.user_id == user.id
    if guest_id:
        return collection.user_id is None and collection.guest_session_id == guest_id
    return False


def _authorized_collection_count(
    collection_id: int,
    user: User | None = None,
    guest_id: str | None = None,
) -> int:
    auth_conv_ids = _authorized_conversations_query(
        user=user, guest_id=guest_id
    ).with_entities(Conversation.id)
    return (
        db.session.query(ImageCollectionItem.id)
        .join(ImageAttachment, ImageCollectionItem.image_id == ImageAttachment.id)
        .join(Message, ImageAttachment.message_id == Message.id)
        .filter(
            ImageCollectionItem.collection_id == collection_id,
            Message.conversation_id.in_(auth_conv_ids),
        )
        .count()
    )


def _serialize_collection(
    collection: ImageCollection,
    user: User | None = None,
    guest_id: str | None = None,
) -> dict:
    return {
        "id": collection.public_id,
        "name": collection.name,
        "image_count": _authorized_collection_count(
            collection.id, user=user, guest_id=guest_id
        ),
        "created_at": collection.created_at.isoformat() if collection.created_at else None,
        "updated_at": collection.updated_at.isoformat() if collection.updated_at else None,
    }


def list_user_collections(
    user: User | None = None,
    guest_id: str | None = None,
) -> list[dict]:
    """Return all collections owned by the current user/session with authorized image counts."""
    cols = (
        _owned_collections_query(user=user, guest_id=guest_id)
        .order_by(ImageCollection.created_at.desc(), ImageCollection.id.desc())
        .all()
    )
    return [_serialize_collection(c, user=user, guest_id=guest_id) for c in cols]


def create_image_collection(
    name: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Create a named collection owned by the current user/session."""
    clean_name = " ".join((name or "").strip().split())
    if not clean_name:
        return None, "Collection name cannot be empty.", 400
    if len(clean_name) > 80:
        return None, "Collection name must be 80 characters or fewer.", 400
    if user is None and not guest_id:
        return None, "Session required to create collections.", 403

    duplicate = (
        _owned_collections_query(user=user, guest_id=guest_id)
        .filter(db.func.lower(ImageCollection.name) == clean_name.lower())
        .first()
    )
    if duplicate is not None:
        return None, "A collection with this name already exists.", 409

    now = utc_now()
    col = ImageCollection(
        user_id=user.id if user is not None else None,
        guest_session_id=None if user is not None else guest_id,
        name=clean_name,
        created_at=now,
        updated_at=now,
    )
    db.session.add(col)
    db.session.commit()
    return _serialize_collection(col, user=user, guest_id=guest_id), None, 201


def rename_image_collection(
    public_id: str,
    new_name: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Rename a collection if owned by the current viewer."""
    col = ImageCollection.query.filter_by(public_id=(public_id or "").strip()).first()
    if col is None:
        return None, "Collection not found.", 404
    if not _is_collection_owner(col, user=user, guest_id=guest_id):
        return None, "You do not have permission to rename this collection.", 403

    clean_name = " ".join((new_name or "").strip().split())
    if not clean_name:
        return None, "Collection name cannot be empty.", 400
    if len(clean_name) > 80:
        return None, "Collection name must be 80 characters or fewer.", 400

    duplicate = (
        _owned_collections_query(user=user, guest_id=guest_id)
        .filter(
            db.func.lower(ImageCollection.name) == clean_name.lower(),
            ImageCollection.id != col.id,
        )
        .first()
    )
    if duplicate is not None:
        return None, "A collection with this name already exists.", 409

    col.name = clean_name
    col.updated_at = utc_now()
    db.session.commit()
    return _serialize_collection(col, user=user, guest_id=guest_id), None, 200


def delete_image_collection(
    public_id: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Delete an owned collection without deleting any ImageAttachment rows or disk files."""
    col = ImageCollection.query.filter_by(public_id=(public_id or "").strip()).first()
    if col is None:
        return None, "Collection not found.", 404
    if not _is_collection_owner(col, user=user, guest_id=guest_id):
        return None, "You do not have permission to delete this collection.", 403

    col_id = col.public_id
    db.session.delete(col)
    db.session.commit()
    return {"deleted": True, "id": col_id}, None, 200


def set_image_collection_membership(
    public_id: str,
    image_token: str,
    add: bool,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Add or remove an authorized image from an owned collection."""
    col = ImageCollection.query.filter_by(public_id=(public_id or "").strip()).first()
    if col is None:
        return None, "Collection not found.", 404
    if not _is_collection_owner(col, user=user, guest_id=guest_id):
        return None, "You do not have permission to modify this collection.", 403

    row = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(ImageAttachment.token == (image_token or "").strip())
        .first()
    )
    if row is None:
        return None, "Image not found.", 404

    attachment, _msg, conversation = row
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to access this image.", 403

    existing = ImageCollectionItem.query.filter_by(
        collection_id=col.id, image_id=attachment.id
    ).first()
    if add and existing is None:
        db.session.add(
            ImageCollectionItem(
                collection_id=col.id,
                image_id=attachment.id,
                created_at=utc_now(),
            )
        )
    elif not add and existing is not None:
        db.session.delete(existing)

    col.updated_at = utc_now()
    db.session.commit()
    return (
        {
            "collection_id": col.public_id,
            "token": attachment.token,
            "in_collection": bool(add),
            "image_count": _authorized_collection_count(
                col.id, user=user, guest_id=guest_id
            ),
        },
        None,
        200,
    )


def _build_safe_zip_image_filename(
    prompt: str | None,
    token: str,
    ext: str,
    index: int,
    used_names: set[str],
) -> str:
    """Build a safe, readable, collision-free filename for an image inside a ZIP archive."""
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", (prompt or "").strip().lower()).strip("-")
    slug = slug[:40].strip("-") or "ai-image"
    short_tok = re.sub(r"[^a-zA-Z0-9_-]", "", token[:6]) or f"{index}"
    candidate = f"{index:02d}-{slug}-{short_tok}{ext}"
    counter = 1
    while candidate in used_names:
        candidate = f"{index:02d}-{slug}-{short_tok}-{counter}{ext}"
        counter += 1
    used_names.add(candidate)
    return candidate


def build_authorized_images_zip(
    tokens: list[str],
    user: User | None = None,
    guest_id: str | None = None,
    max_images: int = 120,
) -> tuple[bytes | None, str | None, int]:
    """Generate an on-demand ZIP archive of original authorized image files without modifying disk files."""
    if not isinstance(tokens, list):
        return None, "Invalid image selection payload.", 400

    unique_tokens: list[str] = []
    seen = set()
    for raw in tokens:
        if not isinstance(raw, str):
            continue
        tok = raw.strip()
        if tok and tok not in seen:
            seen.add(tok)
            unique_tokens.append(tok)

    if not unique_tokens:
        return None, "Please select at least one image to download.", 400
    if len(unique_tokens) > max_images:
        return None, f"You can download at most {max_images} images at once.", 400

    rows = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(ImageAttachment.token.in_(unique_tokens))
        .all()
    )
    by_token = {att.token: (att, msg, conv) for att, msg, conv in rows}

    entries: list[tuple[str, Path]] = []
    used_names: set[str] = set()

    for idx, tok in enumerate(unique_tokens, start=1):
        match = by_token.get(tok)
        if match is None:
            return None, "One or more selected images could not be found.", 404

        attachment, _msg, conversation = match
        access = resolve_conversation_access(
            conversation,
            user=user,
            guest_id=guest_id,
            join_collaborator=False,
        )
        if not access["allowed"]:
            return None, "You do not have permission to download one or more selected images.", 403

        resolved_att, file_path = get_image_attachment_path(conversation.id, attachment.token)
        if resolved_att is None or file_path is None:
            return None, "One or more selected image files are missing from storage.", 404

        ext = file_path.suffix or IMAGE_MIME_EXTENSIONS.get(attachment.mime_type, ".png")
        arc_name = _build_safe_zip_image_filename(
            attachment.prompt,
            attachment.token,
            ext,
            idx,
            used_names,
        )
        entries.append((arc_name, file_path))

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_STORED) as zf:
        for arc_name, file_path in entries:
            zf.writestr(arc_name, file_path.read_bytes())

    return buf.getvalue(), None, 200


IMAGE_MIME_FORMAT_LABELS = {
    "image/png": "PNG",
    "image/jpeg": "JPEG",
    "image/webp": "WebP",
    "image/gif": "GIF",
}


def _format_file_size(size_bytes: int | None) -> str:
    """Format byte count into a clean human-readable size label."""
    if size_bytes is None or size_bytes < 0:
        return "Unavailable"
    if size_bytes < 1024:
        return f"{size_bytes} B"
    if size_bytes < 1024 * 1024:
        kb = size_bytes / 1024
        return f"{int(kb)} KB" if kb.is_integer() else f"{kb:.1f} KB"
    mb = size_bytes / (1024 * 1024)
    return f"{mb:.2f} MB"


def _read_jpeg_dimensions(fp) -> tuple[int | None, int | None]:
    """Read pixel width and height from JPEG SOF marker without reading pixel data."""
    try:
        while True:
            byte = fp.read(1)
            if not byte:
                return None, None
            if byte != b"\xff":
                continue
            marker_byte = fp.read(1)
            while marker_byte == b"\xff":
                marker_byte = fp.read(1)
            if not marker_byte:
                return None, None
            marker = marker_byte[0]
            if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
                continue
            if marker in (
                0xC0, 0xC1, 0xC2, 0xC3,
                0xC5, 0xC6, 0xC7,
                0xC9, 0xCA, 0xCB,
                0xCD, 0xCE, 0xCF,
            ):
                seg = fp.read(7)
                if len(seg) < 7:
                    return None, None
                height, width = struct.unpack(">HH", seg[3:7])
                return (width, height) if width > 0 and height > 0 else (None, None)
            seg_len_bytes = fp.read(2)
            if len(seg_len_bytes) < 2:
                return None, None
            seg_len = struct.unpack(">H", seg_len_bytes)[0]
            if seg_len < 2:
                return None, None
            fp.seek(seg_len - 2, 1)
    except OSError:
        return None, None


def _read_image_dimensions(file_path: Path) -> tuple[int | None, int | None]:
    """Read image width and height safely from file header bytes without modifying or copying the file."""
    try:
        with file_path.open("rb") as fp:
            header = fp.read(32)
            if len(header) >= 24 and header[:8] == b"\x89PNG\r\n\x1a\n":
                width, height = struct.unpack(">II", header[16:24])
                return (width, height) if width > 0 and height > 0 else (None, None)

            if len(header) >= 10 and header[:6] in (b"GIF87a", b"GIF89a"):
                width, height = struct.unpack("<HH", header[6:10])
                return (width, height) if width > 0 and height > 0 else (None, None)

            if len(header) >= 20 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
                chunk = header[12:16]
                if chunk == b"VP8X" and len(header) >= 30:
                    width = int.from_bytes(header[24:27], "little") + 1
                    height = int.from_bytes(header[27:30], "little") + 1
                    return (width, height) if width > 0 and height > 0 else (None, None)
                if chunk == b"VP8L" and len(header) >= 25 and header[20] == 0x2F:
                    bits = int.from_bytes(header[21:25], "little")
                    width = (bits & 0x3FFF) + 1
                    height = ((bits >> 14) & 0x3FFF) + 1
                    return (width, height) if width > 0 and height > 0 else (None, None)
                if chunk == b"VP8 " and len(header) >= 30 and header[23:26] == b"\x9d\x01\x2a":
                    raw_w, raw_h = struct.unpack("<HH", header[26:30])
                    width = raw_w & 0x3FFF
                    height = raw_h & 0x3FFF
                    return (width, height) if width > 0 and height > 0 else (None, None)

            if len(header) >= 26 and header[:2] == b"BM":
                width, height = struct.unpack("<Ii", header[18:26])
                abs_h = abs(height)
                return (width, abs_h) if width > 0 and abs_h > 0 else (None, None)

            if len(header) >= 2 and header[:2] == b"\xff\xd8":
                fp.seek(2)
                return _read_jpeg_dimensions(fp)
    except OSError:
        return None, None
    return None, None


def get_authorized_image_details(
    token: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Return full safe metadata and computed image dimensions/size for an authorized Library image."""
    clean_token = (token or "").strip()
    if not clean_token:
        return None, "Image not found.", 404

    row = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(ImageAttachment.token == clean_token)
        .first()
    )
    if row is None:
        return None, "Image not found.", 404

    attachment, _msg, conversation = row
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to access this image.", 403

    _resolved_att, file_path = get_image_attachment_path(
        conversation.id, attachment.token
    )
    width: int | None = None
    height: int | None = None
    size_bytes: int | None = (
        attachment.size_bytes
        if isinstance(attachment.size_bytes, int) and attachment.size_bytes > 0
        else None
    )

    if file_path is not None:
        if size_bytes is None:
            try:
                size_bytes = file_path.stat().st_size
            except OSError:
                size_bytes = None
        width, height = _read_image_dimensions(file_path)

    ext = IMAGE_MIME_EXTENSIONS.get(attachment.mime_type, ".png")
    if file_path is not None and file_path.suffix:
        ext = file_path.suffix

    favorited_ids = _get_favorited_image_ids(
        [attachment.id], user=user, guest_id=guest_id
    )
    archived_ids = _get_archived_image_ids(
        [attachment.id], user=user, guest_id=guest_id
    )
    annotation_map = _get_annotations_map_for_images(
        [attachment.id], user=user, guest_id=guest_id
    )
    tags_map = _get_tags_map_for_images(
        [attachment.id], user=user, guest_id=guest_id
    )
    ann = annotation_map.get(attachment.id, {})
    custom_title = ann.get("custom_title")
    personal_note = ann.get("personal_note")
    format_label = IMAGE_MIME_FORMAT_LABELS.get(
        attachment.mime_type,
        (attachment.mime_type.split("/")[-1].upper() if attachment.mime_type else "IMAGE"),
    )

    return (
        {
            "token": attachment.token,
            "prompt": attachment.prompt,
            "custom_title": custom_title,
            "personal_note": personal_note,
            "display_title": custom_title or attachment.prompt,
            "is_archived": attachment.id in archived_ids,
            "tags": tags_map.get(attachment.id, []),
            "created_at": attachment.created_at.isoformat() if attachment.created_at else None,
            "created_date_label": (
                attachment.created_at.strftime("%b %d, %Y")
                if attachment.created_at
                else ""
            ),
            "conversation_id": conversation.id,
            "conversation_title": conversation.title or "Untitled Chat",
            "conversation_url": url_for(
                "chat.view_conversation",
                conversation_id=conversation.id,
            ),
            "width": width,
            "height": height,
            "dimensions_label": (
                f"{width} \u00d7 {height} px"
                if width is not None and height is not None
                else "Unavailable"
            ),
            "size_bytes": size_bytes,
            "file_size_label": _format_file_size(size_bytes),
            "mime_type": attachment.mime_type,
            "format_label": format_label,
            "model_used": attachment.model_used or "AI Image",
            "is_favorite": attachment.id in favorited_ids,
            "image_url": url_for(
                "chat.api_serve_generated_image",
                conversation_id=conversation.id,
                token=attachment.token,
            ),
            "download_url": url_for(
                "chat.api_serve_generated_image",
                conversation_id=conversation.id,
                token=attachment.token,
                download=1,
            ),
            "download_filename": f"ai-circle-image-{attachment.token[:8]}{ext}",
        },
        None,
        200,
    )


_ANNOTATION_UNSET = object()


def save_image_annotation(
    token: str,
    title=_ANNOTATION_UNSET,
    note=_ANNOTATION_UNSET,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Create, update, or clear private custom title and personal note for an authorized image."""
    clean_token = (token or "").strip()
    if not clean_token:
        return None, "Image not found.", 404

    row = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(ImageAttachment.token == clean_token)
        .first()
    )
    if row is None:
        return None, "Image not found.", 404

    attachment, _msg, conversation = row
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to edit details for this image.", 403

    if user is None and not guest_id:
        return None, "Session identification is required.", 401

    if user is not None:
        existing = ImageAnnotation.query.filter_by(
            image_id=attachment.id, user_id=user.id
        ).first()
    else:
        existing = ImageAnnotation.query.filter_by(
            image_id=attachment.id, user_id=None, guest_session_id=guest_id
        ).first()

    final_title = existing.custom_title if existing else None
    final_note = existing.personal_note if existing else None

    if title is not _ANNOTATION_UNSET:
        if title is not None and not isinstance(title, str):
            return None, "Custom title must be text.", 400
        normalized_title = " ".join((title or "").strip().split())
        if len(normalized_title) > MAX_IMAGE_CUSTOM_TITLE_LENGTH:
            return (
                None,
                f"Custom title must be {MAX_IMAGE_CUSTOM_TITLE_LENGTH} characters or fewer.",
                400,
            )
        final_title = normalized_title or None

    if note is not _ANNOTATION_UNSET:
        if note is not None and not isinstance(note, str):
            return None, "Personal note must be text.", 400
        normalized_note = (note or "").strip()
        if len(normalized_note) > MAX_IMAGE_PERSONAL_NOTE_LENGTH:
            return (
                None,
                f"Personal note must be {MAX_IMAGE_PERSONAL_NOTE_LENGTH} characters or fewer.",
                400,
            )
        final_note = normalized_note or None

    now = utc_now()
    if final_title is None and final_note is None:
        if existing is not None:
            db.session.delete(existing)
            db.session.commit()
    elif existing is not None:
        existing.custom_title = final_title
        existing.personal_note = final_note
        existing.updated_at = now
        db.session.commit()
    else:
        db.session.add(
            ImageAnnotation(
                image_id=attachment.id,
                user_id=user.id if user is not None else None,
                guest_session_id=None if user is not None else guest_id,
                custom_title=final_title,
                personal_note=final_note,
                created_at=now,
                updated_at=now,
            )
        )
        db.session.commit()

    return (
        {
            "token": attachment.token,
            "custom_title": final_title,
            "personal_note": final_note,
            "display_title": final_title or attachment.prompt,
        },
        None,
        200,
    )


def _find_authorized_image_row(
    token: str,
    user: User | None = None,
    guest_id: str | None = None,
    forbidden_message: str = "You do not have permission to access this image.",
):
    """Fetch (attachment, message, conversation) by token and enforce conversation access."""
    clean_token = (token or "").strip()
    if not clean_token:
        return None, "Image not found.", 404

    row = (
        db.session.query(ImageAttachment, Message, Conversation)
        .join(Message, ImageAttachment.message_id == Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(ImageAttachment.token == clean_token)
        .first()
    )
    if row is None:
        return None, "Image not found.", 404

    _att, _msg, conversation = row
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, forbidden_message, 403
    return row, None, 200


def set_image_archive_status(
    token: str,
    archived: bool | None = None,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Archive or restore an authorized generated image privately for the current viewer."""
    row, err, status = _find_authorized_image_row(
        token,
        user=user,
        guest_id=guest_id,
        forbidden_message="You do not have permission to archive this image.",
    )
    if err:
        return None, err, status

    if user is None and not guest_id:
        return None, "Session identification is required.", 401

    attachment, _msg, _conv = row
    if user is not None:
        existing = ImageArchive.query.filter_by(
            image_id=attachment.id, user_id=user.id
        ).first()
    else:
        existing = ImageArchive.query.filter_by(
            image_id=attachment.id, user_id=None, guest_session_id=guest_id
        ).first()

    should_archive = (existing is None) if archived is None else bool(archived)
    if should_archive and existing is None:
        db.session.add(
            ImageArchive(
                image_id=attachment.id,
                user_id=user.id if user is not None else None,
                guest_session_id=None if user is not None else guest_id,
                created_at=utc_now(),
            )
        )
    elif not should_archive and existing is not None:
        db.session.delete(existing)

    db.session.commit()
    return (
        {
            "token": attachment.token,
            "is_archived": should_archive,
            "archived_count": count_viewer_archived_images(user=user, guest_id=guest_id),
        },
        None,
        200,
    )


def add_tag_to_image(
    image_token: str,
    tag_name: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Attach a private custom tag (creating it if new) to an authorized image."""
    row, err, status = _find_authorized_image_row(
        image_token,
        user=user,
        guest_id=guest_id,
        forbidden_message="You do not have permission to tag this image.",
    )
    if err:
        return None, err, status

    if user is None and not guest_id:
        return None, "Session identification is required.", 401

    if tag_name is not None and not isinstance(tag_name, str):
        return None, "Tag name must be text.", 400
    clean_name = " ".join((tag_name or "").strip().split())
    if not clean_name:
        return None, "Tag name cannot be empty.", 400
    if len(clean_name) > MAX_IMAGE_TAG_LENGTH:
        return (
            None,
            f"Tag name must be {MAX_IMAGE_TAG_LENGTH} characters or fewer.",
            400,
        )

    attachment, _msg, _conv = row
    normalized = clean_name.lower()

    existing_tag = _owned_tags_query(user=user, guest_id=guest_id).filter(
        ImageTag.normalized_name == normalized
    ).first()

    if existing_tag is None:
        if _owned_tags_query(user=user, guest_id=guest_id).count() >= MAX_TAGS_PER_USER:
            return None, f"You can create up to {MAX_TAGS_PER_USER} custom tags.", 400
        now = utc_now()
        existing_tag = ImageTag(
            user_id=user.id if user is not None else None,
            guest_session_id=None if user is not None else guest_id,
            name=clean_name,
            normalized_name=normalized,
            created_at=now,
            updated_at=now,
        )
        db.session.add(existing_tag)
        db.session.flush()

    link = ImageTagItem.query.filter_by(
        tag_id=existing_tag.id, image_id=attachment.id
    ).first()
    if link is None:
        current_img_tags = _get_tags_map_for_images(
            [attachment.id], user=user, guest_id=guest_id
        ).get(attachment.id, [])
        if len(current_img_tags) >= MAX_TAGS_PER_IMAGE:
            db.session.rollback()
            return (
                None,
                f"An image can have at most {MAX_TAGS_PER_IMAGE} custom tags.",
                400,
            )
        db.session.add(
            ImageTagItem(
                tag_id=existing_tag.id,
                image_id=attachment.id,
                created_at=utc_now(),
            )
        )

    existing_tag.updated_at = utc_now()
    db.session.commit()
    image_tags = _get_tags_map_for_images(
        [attachment.id], user=user, guest_id=guest_id
    ).get(attachment.id, [])
    return (
        {
            "token": attachment.token,
            "tag": _serialize_tag(existing_tag, user=user, guest_id=guest_id),
            "tags": image_tags,
            "all_tags": list_user_tags(user=user, guest_id=guest_id),
        },
        None,
        200,
    )


def remove_tag_from_image(
    image_token: str,
    tag_public_id: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Remove a private custom tag from an authorized image."""
    tag = ImageTag.query.filter_by(public_id=(tag_public_id or "").strip()).first()
    if tag is None:
        return None, "Tag not found.", 404
    if not _is_tag_owner(tag, user=user, guest_id=guest_id):
        return None, "You do not have permission to modify this tag.", 403

    row, err, status = _find_authorized_image_row(
        image_token,
        user=user,
        guest_id=guest_id,
        forbidden_message="You do not have permission to access this image.",
    )
    if err:
        return None, err, status

    attachment, _msg, _conv = row
    link = ImageTagItem.query.filter_by(
        tag_id=tag.id, image_id=attachment.id
    ).first()
    if link is not None:
        db.session.delete(link)
        tag.updated_at = utc_now()
        db.session.commit()

    image_tags = _get_tags_map_for_images(
        [attachment.id], user=user, guest_id=guest_id
    ).get(attachment.id, [])
    return (
        {
            "token": attachment.token,
            "removed_tag_id": tag.public_id,
            "tags": image_tags,
            "all_tags": list_user_tags(user=user, guest_id=guest_id),
        },
        None,
        200,
    )


def rename_image_tag(
    tag_public_id: str,
    new_name: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Rename a viewer-owned custom tag without affecting other users."""
    tag = ImageTag.query.filter_by(public_id=(tag_public_id or "").strip()).first()
    if tag is None:
        return None, "Tag not found.", 404
    if not _is_tag_owner(tag, user=user, guest_id=guest_id):
        return None, "You do not have permission to rename this tag.", 403

    if new_name is not None and not isinstance(new_name, str):
        return None, "Tag name must be text.", 400
    clean_name = " ".join((new_name or "").strip().split())
    if not clean_name:
        return None, "Tag name cannot be empty.", 400
    if len(clean_name) > MAX_IMAGE_TAG_LENGTH:
        return (
            None,
            f"Tag name must be {MAX_IMAGE_TAG_LENGTH} characters or fewer.",
            400,
        )

    normalized = clean_name.lower()
    dup = _owned_tags_query(user=user, guest_id=guest_id).filter(
        ImageTag.normalized_name == normalized,
        ImageTag.id != tag.id,
    ).first()
    if dup is not None:
        return None, "A tag with this name already exists.", 409

    tag.name = clean_name
    tag.normalized_name = normalized
    tag.updated_at = utc_now()
    db.session.commit()
    return _serialize_tag(tag, user=user, guest_id=guest_id), None, 200


def delete_image_tag(
    tag_public_id: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Delete a viewer-owned custom tag definition without deleting any images."""
    tag = ImageTag.query.filter_by(public_id=(tag_public_id or "").strip()).first()
    if tag is None:
        return None, "Tag not found.", 404
    if not _is_tag_owner(tag, user=user, guest_id=guest_id):
        return None, "You do not have permission to delete this tag.", 403

    pub_id = tag.public_id
    db.session.delete(tag)
    db.session.commit()
    return {"deleted": True, "id": pub_id}, None, 200


def _get_collection_names_map_for_images(
    image_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> dict[int, list[str]]:
    """Map each image_id to viewer-owned collection names containing it."""
    if not image_ids:
        return {}
    if user is not None:
        owner_filter = ImageCollection.user_id == user.id
    elif guest_id:
        owner_filter = db.and_(
            ImageCollection.user_id.is_(None),
            ImageCollection.guest_session_id == guest_id,
        )
    else:
        return {}

    rows = (
        db.session.query(ImageCollectionItem.image_id, ImageCollection.name)
        .join(ImageCollection, ImageCollectionItem.collection_id == ImageCollection.id)
        .filter(ImageCollectionItem.image_id.in_(image_ids), owner_filter)
        .order_by(db.func.lower(ImageCollection.name).asc())
        .all()
    )
    mapping: dict[int, list[str]] = {}
    for img_id, col_name in rows:
        mapping.setdefault(img_id, []).append(col_name)
    return mapping


def _csv_safe_cell(value) -> str:
    """Serialize a CSV cell cleanly while neutralizing spreadsheet formula injection."""
    if value is None:
        return ""
    text = str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def export_authorized_library_metadata(
    export_format: str = "json",
    scope: str = "filtered",
    user: User | None = None,
    guest_id: str | None = None,
    prompt_query: str | None = None,
    conversation_id: int | None = None,
    sort_order: str = "newest",
    favorites_only: bool = False,
    collection_id: str | None = None,
    tag_id: str | None = None,
    archived_mode: str = "active",
    month_filter: str | None = None,
) -> tuple[bytes | None, str | None, str | None, int]:
    """Generate safe CSV or JSON Library metadata export strictly scoped to viewer permissions."""
    fmt = (export_format or "json").strip().lower()
    if fmt not in ("json", "csv"):
        return None, None, "Unsupported export format. Choose 'json' or 'csv'.", 400

    clean_scope = (scope or "filtered").strip().lower()
    if clean_scope not in ("filtered", "all"):
        return None, None, "Unsupported export scope. Choose 'filtered' or 'all'.", 400

    if clean_scope == "all":
        query = _build_library_images_query(
            user=user,
            guest_id=guest_id,
            sort_order=sort_order,
            archived_mode="all",
        )
    else:
        query = _build_library_images_query(
            user=user,
            guest_id=guest_id,
            prompt_query=prompt_query,
            conversation_id=conversation_id,
            sort_order=sort_order,
            favorites_only=favorites_only,
            collection_id=collection_id,
            tag_id=tag_id,
            archived_mode=archived_mode,
            month_filter=month_filter,
        )

    rows = query.all() if query is not None else []
    image_ids = [att.id for att, _, _ in rows]
    favorited_ids = _get_favorited_image_ids(image_ids, user=user, guest_id=guest_id)
    archived_ids = _get_archived_image_ids(image_ids, user=user, guest_id=guest_id)
    col_names_map = _get_collection_names_map_for_images(
        image_ids, user=user, guest_id=guest_id
    )
    tags_map = _get_tags_map_for_images(image_ids, user=user, guest_id=guest_id)
    annotation_map = _get_annotations_map_for_images(
        image_ids, user=user, guest_id=guest_id
    )

    records: list[dict] = []
    for attachment, _msg, conversation in rows:
        _resolved_att, file_path = get_image_attachment_path(
            conversation.id, attachment.token
        )
        width, height = _read_image_dimensions(file_path) if file_path is not None else (None, None)
        size_bytes: int | None = (
            attachment.size_bytes
            if isinstance(attachment.size_bytes, int) and attachment.size_bytes > 0
            else None
        )
        if size_bytes is None and file_path is not None:
            try:
                size_bytes = file_path.stat().st_size
            except OSError:
                size_bytes = None

        ann = annotation_map.get(attachment.id, {})
        custom_title = ann.get("custom_title")
        personal_note = ann.get("personal_note")
        tag_names = [t["name"] for t in tags_map.get(attachment.id, [])]
        col_names = col_names_map.get(attachment.id, [])
        format_label = IMAGE_MIME_FORMAT_LABELS.get(
            attachment.mime_type,
            (attachment.mime_type.split("/")[-1].upper() if attachment.mime_type else "IMAGE"),
        )

        records.append(
            {
                "token": attachment.token,
                "title": custom_title or attachment.prompt,
                "custom_title": custom_title,
                "original_prompt": attachment.prompt,
                "personal_note": personal_note,
                "created_at": attachment.created_at.isoformat() if attachment.created_at else None,
                "width": width,
                "height": height,
                "dimensions": (
                    f"{width} \u00d7 {height} px"
                    if width is not None and height is not None
                    else "Unavailable"
                ),
                "size_bytes": size_bytes,
                "file_size": _format_file_size(size_bytes),
                "format": format_label,
                "model_used": attachment.model_used or "AI Image",
                "conversation_title": conversation.title or "Untitled Chat",
                "is_favorite": attachment.id in favorited_ids,
                "collections": col_names,
                "tags": tag_names,
                "is_archived": attachment.id in archived_ids,
            }
        )

    if fmt == "json":
        payload = json.dumps(
            {
                "exported_at": utc_now().isoformat(),
                "scope": clean_scope,
                "count": len(records),
                "images": records,
            },
            indent=2,
            ensure_ascii=False,
        ).encode("utf-8")
        return payload, "application/json; charset=utf-8", None, 200

    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(
        [
            "token",
            "title",
            "custom_title",
            "original_prompt",
            "personal_note",
            "created_at",
            "width",
            "height",
            "dimensions",
            "size_bytes",
            "file_size",
            "format",
            "model_used",
            "conversation_title",
            "is_favorite",
            "collections",
            "tags",
            "is_archived",
        ]
    )
    for rec in records:
        writer.writerow(
            [
                _csv_safe_cell(rec["token"]),
                _csv_safe_cell(rec["title"]),
                _csv_safe_cell(rec["custom_title"]),
                _csv_safe_cell(rec["original_prompt"]),
                _csv_safe_cell(rec["personal_note"]),
                _csv_safe_cell(rec["created_at"]),
                "" if rec["width"] is None else rec["width"],
                "" if rec["height"] is None else rec["height"],
                _csv_safe_cell(rec["dimensions"]),
                "" if rec["size_bytes"] is None else rec["size_bytes"],
                _csv_safe_cell(rec["file_size"]),
                _csv_safe_cell(rec["format"]),
                _csv_safe_cell(rec["model_used"]),
                _csv_safe_cell(rec["conversation_title"]),
                "true" if rec["is_favorite"] else "false",
                _csv_safe_cell(", ".join(rec["collections"])),
                _csv_safe_cell(", ".join(rec["tags"])),
                "true" if rec["is_archived"] else "false",
            ]
        )
    return out.getvalue().encode("utf-8"), "text/csv; charset=utf-8", None, 200


MAX_DUPLICATE_SCAN_IMAGES = 500
MAX_SIMILAR_SCAN_IMAGES = 300
DEFAULT_SIMILARITY_MAX_DISTANCE = 10
MAX_SIMILARITY_MAX_DISTANCE = 24

_DCT_COS_TABLE = [
    [math.cos(((2 * x + 1) * u * math.pi) / 64.0) for x in range(32)]
    for u in range(8)
]


def _stream_file_sha256(file_path: Path, chunk_size: int = 65536) -> str | None:
    """Compute SHA-256 hex digest using chunked streaming without loading full file into RAM."""
    try:
        hasher = hashlib.sha256()
        with file_path.open("rb") as fp:
            while True:
                chunk = fp.read(chunk_size)
                if not chunk:
                    break
                hasher.update(chunk)
        return hasher.hexdigest()
    except OSError:
        return None


def _compute_perceptual_hash_from_pil(pil_img) -> str | None:
    """Compute a 64-bit DCT perceptual hash (16-char hex) invariant to resize and compression."""
    try:
        resampling = getattr(pil_img, "Resampling", None)
        from PIL import Image as PilImage

        lanczos = getattr(getattr(PilImage, "Resampling", PilImage), "LANCZOS", PilImage.BICUBIC)
        gray = pil_img.convert("L").resize((32, 32), lanczos)
        pixels = list(gray.getdata())
        if len(pixels) != 1024:
            return None

        rows_32 = [pixels[r * 32 : (r + 1) * 32] for r in range(32)]

        # 1D row DCT (32 rows x 8 frequency components)
        row_dct = []
        for r in range(32):
            row = rows_32[r]
            row_vals = []
            for v in range(8):
                cos_v = _DCT_COS_TABLE[v]
                s = sum(row[x] * cos_v[x] for x in range(32))
                row_vals.append(s)
            row_dct.append(row_vals)

        # 1D column DCT -> 8x8 low-frequency coefficients
        coeffs: list[float] = []
        for u in range(8):
            cos_u = _DCT_COS_TABLE[u]
            for v in range(8):
                s = sum(row_dct[y][v] * cos_u[y] for y in range(32))
                coeffs.append(s)

        ac_sorted = sorted(coeffs[1:])
        median = ac_sorted[len(ac_sorted) // 2]

        bits = 0
        for idx, val in enumerate(coeffs):
            if val > median:
                bits |= 1 << (63 - idx)
        return f"{bits:016x}"
    except Exception:
        return None


def _compute_perceptual_hash_from_bytes(image_bytes: bytes) -> str | None:
    """Compute perceptual hash directly from in-memory bytes."""
    if not image_bytes:
        return None
    try:
        from PIL import Image as PilImage

        with PilImage.open(io.BytesIO(image_bytes)) as img:
            return _compute_perceptual_hash_from_pil(img)
    except Exception:
        return None


def _compute_perceptual_hash_from_path(file_path: Path) -> str | None:
    """Compute perceptual hash safely from disk file without copying or modifying it."""
    try:
        from PIL import Image as PilImage

        with PilImage.open(file_path) as img:
            return _compute_perceptual_hash_from_pil(img)
    except Exception:
        return None


def _ensure_attachment_hashes(
    rows: list[tuple],
    need_sha256: bool = False,
    need_phash: bool = False,
) -> dict[int, Path | None]:
    """Lazily compute and cache missing hashes on ImageAttachment rows."""
    path_map: dict[int, Path | None] = {}
    dirty = False

    for attachment, _msg, conversation in rows:
        missing_sha = need_sha256 and not attachment.sha256_hash
        missing_phash = need_phash and not attachment.perceptual_hash
        if not (missing_sha or missing_phash):
            continue

        _att, file_path = get_image_attachment_path(conversation.id, attachment.token)
        path_map[attachment.id] = file_path
        if file_path is None:
            continue

        if missing_sha:
            digest = _stream_file_sha256(file_path)
            if digest:
                attachment.sha256_hash = digest
                dirty = True
        if missing_phash:
            phash = _compute_perceptual_hash_from_path(file_path)
            if phash:
                attachment.perceptual_hash = phash
                dirty = True

    if dirty:
        db.session.commit()
    return path_map


def _serialize_scan_group_item(
    attachment: ImageAttachment,
    conversation: Conversation,
    favorited_ids: set[int],
    archived_ids: set[int],
    annotation_map: dict[int, dict],
    include_dimensions: bool = False,
    cached_path: Path | None = None,
    extra: dict | None = None,
) -> dict:
    """Serialize safe Library metadata for Duplicate / Similar image comparison cards."""
    ann = annotation_map.get(attachment.id, {})
    custom_title = ann.get("custom_title")
    ext = IMAGE_MIME_EXTENSIONS.get(attachment.mime_type, ".png")
    format_label = IMAGE_MIME_FORMAT_LABELS.get(
        attachment.mime_type,
        (attachment.mime_type.split("/")[-1].upper() if attachment.mime_type else "IMAGE"),
    )

    size_bytes = (
        attachment.size_bytes
        if isinstance(attachment.size_bytes, int) and attachment.size_bytes > 0
        else None
    )
    width = None
    height = None
    if include_dimensions or size_bytes is None:
        fp = cached_path
        if fp is None:
            _att, fp = get_image_attachment_path(conversation.id, attachment.token)
        if fp is not None:
            if size_bytes is None:
                try:
                    size_bytes = fp.stat().st_size
                except OSError:
                    size_bytes = None
            if include_dimensions:
                width, height = _read_image_dimensions(fp)

    item = {
        "token": attachment.token,
        "title": custom_title or attachment.prompt,
        "custom_title": custom_title,
        "prompt": attachment.prompt,
        "created_at": attachment.created_at.isoformat() if attachment.created_at else None,
        "created_date_label": (
            attachment.created_at.strftime("%b %d, %Y")
            if attachment.created_at
            else ""
        ),
        "conversation_id": conversation.id,
        "conversation_title": conversation.title or "Untitled Chat",
        "conversation_url": url_for(
            "chat.view_conversation",
            conversation_id=conversation.id,
        ),
        "image_url": url_for(
            "chat.api_serve_generated_image",
            conversation_id=conversation.id,
            token=attachment.token,
        ),
        "download_url": url_for(
            "chat.api_serve_generated_image",
            conversation_id=conversation.id,
            token=attachment.token,
            download=1,
        ),
        "download_filename": f"ai-circle-image-{attachment.token[:8]}{ext}",
        "is_favorite": attachment.id in favorited_ids,
        "is_archived": attachment.id in archived_ids,
        "format_label": format_label,
        "size_bytes": size_bytes,
        "file_size_label": _format_file_size(size_bytes),
    }
    if include_dimensions:
        item["width"] = width
        item["height"] = height
        item["dimensions_label"] = (
            f"{width} \u00d7 {height} px"
            if width is not None and height is not None
            else "Unavailable"
        )
    if extra:
        item.update(extra)
    return item


def find_authorized_duplicate_image_groups(
    user: User | None = None,
    guest_id: str | None = None,
    max_scan: int = MAX_DUPLICATE_SCAN_IMAGES,
) -> dict:
    """Detect groups of exact byte-identical images authorized to the current viewer."""
    safe_limit = max(1, min(int(max_scan or MAX_DUPLICATE_SCAN_IMAGES), MAX_DUPLICATE_SCAN_IMAGES))
    query = _build_library_images_query(
        user=user,
        guest_id=guest_id,
        sort_order="newest",
        archived_mode="all",
    )
    if query is None:
        return {
            "groups": [],
            "group_count": 0,
            "duplicate_image_count": 0,
            "scanned_count": 0,
            "truncated": False,
        }

    total_available = query.count()
    rows = query.limit(safe_limit).all()
    path_map = _ensure_attachment_hashes(rows, need_sha256=True, need_phash=False)

    buckets: dict[str, list[tuple]] = {}
    for row in rows:
        digest = row[0].sha256_hash
        if digest:
            buckets.setdefault(digest, []).append(row)

    dup_buckets = [grp for grp in buckets.values() if len(grp) >= 2]
    all_dup_ids = [r[0].id for grp in dup_buckets for r in grp]
    favorited_ids = _get_favorited_image_ids(all_dup_ids, user=user, guest_id=guest_id)
    archived_ids = _get_archived_image_ids(all_dup_ids, user=user, guest_id=guest_id)
    annotation_map = _get_annotations_map_for_images(all_dup_ids, user=user, guest_id=guest_id)

    groups_out = []
    for idx, grp in enumerate(dup_buckets, start=1):
        serialized = [
            _serialize_scan_group_item(
                att,
                conv,
                favorited_ids,
                archived_ids,
                annotation_map,
                include_dimensions=False,
                cached_path=path_map.get(att.id),
            )
            for att, _msg, conv in grp
        ]
        groups_out.append(
            {
                "group_index": idx,
                "count": len(serialized),
                "file_size_label": serialized[0]["file_size_label"],
                "format_label": serialized[0]["format_label"],
                "images": serialized,
            }
        )

    return {
        "groups": groups_out,
        "group_count": len(groups_out),
        "duplicate_image_count": sum(g["count"] for g in groups_out),
        "scanned_count": len(rows),
        "truncated": total_available > len(rows),
    }


def find_authorized_similar_image_groups(
    user: User | None = None,
    guest_id: str | None = None,
    threshold: int = DEFAULT_SIMILARITY_MAX_DISTANCE,
    max_scan: int = MAX_SIMILAR_SCAN_IMAGES,
) -> dict:
    """Detect groups of visually similar images using cached 64-bit perceptual hashes."""
    safe_threshold = max(0, min(int(threshold if threshold is not None else DEFAULT_SIMILARITY_MAX_DISTANCE), MAX_SIMILARITY_MAX_DISTANCE))
    safe_limit = max(1, min(int(max_scan or MAX_SIMILAR_SCAN_IMAGES), MAX_SIMILAR_SCAN_IMAGES))

    query = _build_library_images_query(
        user=user,
        guest_id=guest_id,
        sort_order="newest",
        archived_mode="all",
    )
    if query is None:
        return {
            "groups": [],
            "group_count": 0,
            "similar_image_count": 0,
            "threshold": safe_threshold,
            "scanned_count": 0,
            "truncated": False,
        }

    total_available = query.count()
    rows = query.limit(safe_limit).all()
    path_map = _ensure_attachment_hashes(rows, need_sha256=False, need_phash=True)

    hashed_rows: list[tuple[tuple, int]] = []
    for row in rows:
        ph = row[0].perceptual_hash
        if not ph:
            continue
        try:
            hashed_rows.append((row, int(ph, 16)))
        except ValueError:
            continue

    n = len(hashed_rows)
    parent = list(range(n))

    def _find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def _union(a: int, b: int) -> None:
        ra, rb = _find(a), _find(b)
        if ra != rb:
            if ra < rb:
                parent[rb] = ra
            else:
                parent[ra] = rb

    for i in range(n):
        hi = hashed_rows[i][1]
        for j in range(i + 1, n):
            if (hi ^ hashed_rows[j][1]).bit_count() <= safe_threshold:
                _union(i, j)

    comp_map: dict[int, list[int]] = {}
    for i in range(n):
        comp_map.setdefault(_find(i), []).append(i)

    sim_components = [idxs for idxs in comp_map.values() if len(idxs) >= 2]
    all_sim_ids = [hashed_rows[i][0][0].id for idxs in sim_components for i in idxs]
    favorited_ids = _get_favorited_image_ids(all_sim_ids, user=user, guest_id=guest_id)
    archived_ids = _get_archived_image_ids(all_sim_ids, user=user, guest_id=guest_id)
    annotation_map = _get_annotations_map_for_images(all_sim_ids, user=user, guest_id=guest_id)

    groups_out = []
    for g_idx, idxs in enumerate(sim_components, start=1):
        anchor_hash = hashed_rows[idxs[0]][1]
        serialized = []
        for idx_pos in idxs:
            (att, _msg, conv), h_val = hashed_rows[idx_pos]
            dist = (anchor_hash ^ h_val).bit_count()
            sim_pct = round(((64 - dist) / 64.0) * 100)
            serialized.append(
                _serialize_scan_group_item(
                    att,
                    conv,
                    favorited_ids,
                    archived_ids,
                    annotation_map,
                    include_dimensions=True,
                    cached_path=path_map.get(att.id),
                    extra={
                        "distance": dist,
                        "similarity_percent": sim_pct,
                    },
                )
            )
        groups_out.append(
            {
                "group_index": g_idx,
                "count": len(serialized),
                "images": serialized,
            }
        )

    return {
        "groups": groups_out,
        "group_count": len(groups_out),
        "similar_image_count": sum(g["count"] for g in groups_out),
        "threshold": safe_threshold,
        "scanned_count": len(rows),
        "truncated": total_available > len(rows),
    }


def get_authorized_library_stats(
    user: User | None = None,
    guest_id: str | None = None,
) -> dict:
    """Compute private overview statistics and monthly activity from DB metadata only."""
    auth_conv_ids = _authorized_conversations_query(
        user=user, guest_id=guest_id
    ).with_entities(Conversation.id)

    att_rows = (
        db.session.query(ImageAttachment.id, ImageAttachment.created_at)
        .join(Message, ImageAttachment.message_id == Message.id)
        .filter(Message.conversation_id.in_(auth_conv_ids))
        .all()
    )

    distinct_dates: dict[int, object] = {}
    for att_id, created_at in att_rows:
        if att_id not in distinct_dates:
            distinct_dates[att_id] = created_at

    total_images = len(distinct_dates)
    all_ids = list(distinct_dates.keys())

    archived_count = len(_get_archived_image_ids(all_ids, user=user, guest_id=guest_id))
    active_images = max(0, total_images - archived_count)
    favorites_count = len(_get_favorited_image_ids(all_ids, user=user, guest_id=guest_id))
    collections_count = _owned_collections_query(user=user, guest_id=guest_id).count()
    tags_count = _owned_tags_query(user=user, guest_id=guest_id).count()

    # Viewer's top used tags strictly scoped to authorized images
    if user is not None:
        tag_owner_filter = ImageTag.user_id == user.id
    elif guest_id:
        tag_owner_filter = db.and_(
            ImageTag.user_id.is_(None),
            ImageTag.guest_session_id == guest_id,
        )
    else:
        tag_owner_filter = db.literal(False)

    top_tag_rows = (
        db.session.query(
            ImageTag.public_id,
            ImageTag.name,
            db.func.count(db.func.distinct(ImageTagItem.image_id)).label("cnt"),
        )
        .join(ImageTagItem, ImageTagItem.tag_id == ImageTag.id)
        .join(ImageAttachment, ImageTagItem.image_id == ImageAttachment.id)
        .join(Message, ImageAttachment.message_id == Message.id)
        .filter(tag_owner_filter, Message.conversation_id.in_(auth_conv_ids))
        .group_by(ImageTag.id, ImageTag.public_id, ImageTag.name)
        .order_by(db.text("cnt DESC"), db.func.lower(ImageTag.name).asc())
        .limit(6)
        .all()
    )
    top_tags = [
        {"id": pub_id, "name": name, "count": cnt}
        for pub_id, name, cnt in top_tag_rows
        if cnt > 0
    ]

    month_buckets: dict[tuple[int, int], int] = {}
    for created_at in distinct_dates.values():
        if created_at is not None:
            key = (created_at.year, created_at.month)
            month_buckets[key] = month_buckets.get(key, 0) + 1

    from datetime import datetime as _dt

    monthly_activity = []
    for year, month in sorted(month_buckets.keys(), reverse=True)[:12]:
        label = _dt(year, month, 1).strftime("%b %Y")
        monthly_activity.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "label": label,
                "count": month_buckets[(year, month)],
            }
        )

    return {
        "total_images": total_images,
        "active_images": active_images,
        "archived_images": archived_count,
        "favorites_count": favorites_count,
        "collections_count": collections_count,
        "tags_count": tags_count,
        "top_tags": top_tags,
        "monthly_activity": monthly_activity,
    }


CONVERSATION_TITLE_MAX_LENGTH = 120
FOLDER_NAME_MAX_LENGTH = 60
MAX_FOLDERS_PER_USER = 50
SEARCH_DEFAULT_LIMIT = 20
SEARCH_MAX_LIMIT = 50


def _escape_like(term: str) -> str:
    """Escape SQL LIKE wildcards (\\\\, %, _) for safe substring matching."""
    return (
        (term or "")
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_")
    )


def _viewer_owner_filter(model_cls, user: User | None = None, guest_id: str | None = None):
    """Build SQLAlchemy ownership predicate for per-viewer (user or guest) tables."""
    if user is not None:
        return model_cls.user_id == user.id
    if guest_id:
        return db.and_(
            model_cls.user_id.is_(None),
            model_cls.guest_session_id == guest_id,
        )
    return db.false()


def _normalize_folder_name(raw_name: str | None) -> tuple[str, str]:
    """Normalize whitespace and lowercase lookup key for a personal conversation folder."""
    clean = " ".join((raw_name or "").strip().split())
    return clean, clean.casefold()


def _get_viewer_conv_metadata_maps(
    conversation_ids: list[int],
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict[int, ConversationPreference], dict[int, ConversationFolder]]:
    """Load viewer-private pin/favorite prefs and folder assignments for conversations."""
    if not conversation_ids or (user is None and not guest_id):
        return {}, {}

    prefs = ConversationPreference.query.filter(
        ConversationPreference.conversation_id.in_(conversation_ids),
        _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
    ).all()
    pref_map = {p.conversation_id: p for p in prefs}

    folder_rows = (
        db.session.query(ConversationFolderItem.conversation_id, ConversationFolder)
        .join(ConversationFolder, ConversationFolderItem.folder_id == ConversationFolder.id)
        .filter(
            ConversationFolderItem.conversation_id.in_(conversation_ids),
            _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
        )
        .all()
    )
    folder_map = {cid: folder for cid, folder in folder_rows}
    return pref_map, folder_map


def serialize_conversations_with_viewer_meta(
    conversations: list[Conversation],
    user: User | None = None,
    guest_id: str | None = None,
) -> list[dict]:
    """Serialize conversations with viewer-private pin, favorite, folder, and rename flags."""
    if not conversations:
        return []
    conv_ids = [c.id for c in conversations]
    pref_map, folder_map = _get_viewer_conv_metadata_maps(
        conv_ids, user=user, guest_id=guest_id
    )
    results = []
    for conv in conversations:
        access = resolve_conversation_access(
            conv, user=user, guest_id=guest_id, join_collaborator=False
        )
        item = conv.to_dict(access=access)
        pref = pref_map.get(conv.id)
        folder = folder_map.get(conv.id)
        item["is_pinned"] = bool(pref and pref.is_pinned)
        item["pinned_at"] = (
            pref.pinned_at.isoformat() if (pref and pref.pinned_at) else None
        )
        item["is_favorite"] = bool(pref and pref.is_favorite)
        item["is_archived"] = bool(pref and pref.is_archived)
        item["archived_at"] = (
            pref.archived_at.isoformat() if (pref and pref.archived_at) else None
        )
        item["is_trashed"] = bool(pref and pref.is_trashed)
        item["trashed_at"] = (
            pref.trashed_at.isoformat() if (pref and pref.trashed_at) else None
        )
        item["folder_id"] = folder.public_id if folder else None
        item["folder_name"] = folder.name if folder else None
        results.append(item)
    return results


def enrich_conversation_dict(
    data: dict,
    conversation_id: int,
    user: User | None = None,
    guest_id: str | None = None,
) -> dict:
    """Attach viewer-private pin, favorite, and folder metadata to a serialized conversation dict."""
    pref_map, folder_map = _get_viewer_conv_metadata_maps(
        [conversation_id], user=user, guest_id=guest_id
    )
    pref = pref_map.get(conversation_id)
    folder = folder_map.get(conversation_id)
    data["is_pinned"] = bool(pref and pref.is_pinned)
    data["pinned_at"] = (
        pref.pinned_at.isoformat() if (pref and pref.pinned_at) else None
    )
    data["is_favorite"] = bool(pref and pref.is_favorite)
    data["is_archived"] = bool(pref and pref.is_archived)
    data["archived_at"] = (
        pref.archived_at.isoformat() if (pref and pref.archived_at) else None
    )
    data["is_trashed"] = bool(pref and pref.is_trashed)
    data["trashed_at"] = (
        pref.trashed_at.isoformat() if (pref and pref.trashed_at) else None
    )
    data["folder_id"] = folder.public_id if folder else None
    data["folder_name"] = folder.name if folder else None

    if "messages" in data and isinstance(data["messages"], list) and data["messages"]:
        msg_ids = [m["id"] for m in data["messages"] if isinstance(m, dict) and "id" in m]
        saved_map: dict[int, str] = {}
        if msg_ids and (user is not None or guest_id):
            saved_records = SavedMessage.query.filter(
                SavedMessage.message_id.in_(msg_ids),
                _viewer_owner_filter(SavedMessage, user=user, guest_id=guest_id),
            ).all()
            saved_map = {s.message_id: s.note or "" for s in saved_records}
        for m in data["messages"]:
            if isinstance(m, dict) and "id" in m:
                mid = m["id"]
                m["is_saved"] = mid in saved_map
                m["saved_note"] = saved_map.get(mid, "")

    return data


def _filtered_authorized_conversations_query(
    user: User | None = None,
    guest_id: str | None = None,
    status: str = "active",
    favorites_only: bool = False,
    folder_public_id: str | None = None,
    unfiled_only: bool = False,
):
    """Build an authorized Conversation query filtered by status (active/archived/trash), favorites, or folder."""
    query = _authorized_conversations_query(user=user, guest_id=guest_id)
    clean_status = (status or "active").strip().lower()

    if clean_status == "archived":
        if user is None and not guest_id:
            return query.filter(db.false())
        archived_ids = db.select(ConversationPreference.conversation_id).where(
            _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
            ConversationPreference.is_archived.is_(True),
            ConversationPreference.is_trashed.is_(False),
        )
        query = query.filter(Conversation.id.in_(archived_ids))
    elif clean_status == "trash":
        if user is None and not guest_id:
            return query.filter(db.false())
        trashed_ids = db.select(ConversationPreference.conversation_id).where(
            _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
            ConversationPreference.is_trashed.is_(True),
        )
        query = query.filter(Conversation.id.in_(trashed_ids))
    elif clean_status == "active":
        if user is not None or guest_id:
            hidden_ids = db.select(ConversationPreference.conversation_id).where(
                _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
                db.or_(
                    ConversationPreference.is_archived.is_(True),
                    ConversationPreference.is_trashed.is_(True),
                ),
            )
            query = query.filter(~Conversation.id.in_(hidden_ids))
    # clean_status == "all" does not filter by archive/trash

    if favorites_only:
        if user is None and not guest_id:
            return query.filter(db.false())
        fav_ids = db.select(ConversationPreference.conversation_id).where(
            _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
            ConversationPreference.is_favorite.is_(True),
        )
        query = query.filter(Conversation.id.in_(fav_ids))

    if folder_public_id:
        if user is None and not guest_id:
            return query.filter(db.false())
        folder = ConversationFolder.query.filter(
            ConversationFolder.public_id == folder_public_id.strip(),
            _viewer_owner_filter(ConversationFolder, user=user, guest_id=guest_id),
        ).first()
        if folder is None:
            return query.filter(db.false())
        in_folder_ids = db.select(ConversationFolderItem.conversation_id).where(
            ConversationFolderItem.folder_id == folder.id,
            _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
        )
        query = query.filter(Conversation.id.in_(in_folder_ids))
    elif unfiled_only:
        if user is not None or guest_id:
            filed_ids = db.select(ConversationFolderItem.conversation_id).where(
                _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
            )
            query = query.filter(~Conversation.id.in_(filed_ids))

    return query


def list_organized_conversations(
    user: User | None = None,
    guest_id: str | None = None,
    limit: int = 60,
    status: str = "active",
    favorites_only: bool = False,
    folder_public_id: str | None = None,
    unfiled_only: bool = False,
) -> list[dict]:
    """List authorized conversations ordered with pinned chats first and viewer metadata."""
    clean_limit = max(1, min(int(limit or 60), 200))
    clean_status = (status or "active").strip().lower()
    query = _filtered_authorized_conversations_query(
        user=user,
        guest_id=guest_id,
        status=clean_status,
        favorites_only=favorites_only,
        folder_public_id=folder_public_id,
        unfiled_only=unfiled_only,
    )

    if user is not None or guest_id:
        pref_join_cond = db.and_(
            ConversationPreference.conversation_id == Conversation.id,
            _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
        )
        is_pinned_expr = db.func.coalesce(ConversationPreference.is_pinned, False)
        pinned_at_expr = db.func.coalesce(
            ConversationPreference.pinned_at, Conversation.updated_at
        )
        trashed_at_expr = db.func.coalesce(
            ConversationPreference.trashed_at, Conversation.updated_at
        )
        archived_at_expr = db.func.coalesce(
            ConversationPreference.archived_at, Conversation.updated_at
        )

        if clean_status == "trash":
            order_criteria = [
                trashed_at_expr.desc(),
                Conversation.updated_at.desc(),
                Conversation.id.desc(),
            ]
        elif clean_status == "archived":
            order_criteria = [
                is_pinned_expr.desc(),
                archived_at_expr.desc(),
                Conversation.updated_at.desc(),
                Conversation.id.desc(),
            ]
        else:
            order_criteria = [
                is_pinned_expr.desc(),
                pinned_at_expr.desc(),
                Conversation.updated_at.desc(),
                Conversation.id.desc(),
            ]

        conversations = (
            query.outerjoin(ConversationPreference, pref_join_cond)
            .order_by(*order_criteria)
            .limit(clean_limit)
            .all()
        )
    else:
        conversations = (
            query.order_by(Conversation.updated_at.desc(), Conversation.id.desc())
            .limit(clean_limit)
            .all()
        )

    return serialize_conversations_with_viewer_meta(
        conversations, user=user, guest_id=guest_id
    )


def set_conversation_preference(
    conversation_id: int,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
    is_pinned: bool | None = None,
    is_favorite: bool | None = None,
    is_archived: bool | None = None,
    is_trashed: bool | None = None,
) -> tuple[dict | None, str | None, int]:
    """Update private pin, favorite, archive, and trash preferences for an authorized conversation."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to update this conversation.", 403
    if user is None and not guest_id:
        return None, "Session could not be established.", 400

    pref = ConversationPreference.query.filter(
        ConversationPreference.conversation_id == conversation.id,
        _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
    ).first()
    now = utc_now()
    if pref is None:
        pref = ConversationPreference(
            conversation_id=conversation.id,
            user_id=user.id if user is not None else None,
            guest_session_id=None if user is not None else guest_id,
            is_pinned=False,
            pinned_at=None,
            is_favorite=False,
            is_archived=False,
            archived_at=None,
            is_trashed=False,
            trashed_at=None,
            created_at=now,
            updated_at=now,
        )
        db.session.add(pref)

    if is_pinned is not None:
        target_pin = bool(is_pinned)
        if target_pin and not pref.is_pinned:
            pref.pinned_at = now
        elif not target_pin:
            pref.pinned_at = None
        pref.is_pinned = target_pin

    if is_favorite is not None:
        pref.is_favorite = bool(is_favorite)

    if is_archived is not None:
        target_archive = bool(is_archived)
        pref.is_archived = target_archive
        pref.archived_at = now if target_archive else None
        if target_archive:
            pref.is_trashed = False
            pref.trashed_at = None

    if is_trashed is not None:
        target_trash = bool(is_trashed)
        pref.is_trashed = target_trash
        pref.trashed_at = now if target_trash else None
        if not target_trash:
            pref.is_archived = False
            pref.archived_at = None

    pref.updated_at = now
    db.session.commit()

    payload = conversation.to_dict(access=access)
    enrich_conversation_dict(payload, conversation.id, user=user, guest_id=guest_id)
    return payload, None, 200


def set_conversation_archive_status(
    conversation_id: int,
    archived: bool,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Archive or restore an authorized conversation for the current viewer."""
    return set_conversation_preference(
        conversation_id=conversation_id,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        is_archived=bool(archived),
    )


def set_conversation_trash_status(
    conversation_id: int,
    trashed: bool,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Move an authorized conversation to Trash or restore it for the current viewer."""
    return set_conversation_preference(
        conversation_id=conversation_id,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        is_trashed=bool(trashed),
    )


def permanently_delete_conversation(
    conversation_id: int,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Permanently delete an authorized conversation or revoke viewer participation safely."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to delete this conversation.", 403

    is_owner = (
        bool(access.get("is_owner"))
        or access.get("role") == "owner"
        or access.get("access_role") == "owner"
        or (user is not None and conversation.owner_id == user.id)
        or (bool(guest_id) and conversation.guest_id == guest_id and conversation.owner_id is None)
    )

    if is_owner:
        # Collect voice/image storage filenames to clean up files from disk
        voice_filenames = []
        image_filenames = []
        try:
            for msg in conversation.messages:
                if getattr(msg, "voice_attachment", None) and msg.voice_attachment.storage_filename:
                    voice_filenames.append(msg.voice_attachment.storage_filename)
                if getattr(msg, "image_attachment", None) and msg.image_attachment.storage_filename:
                    image_filenames.append(msg.image_attachment.storage_filename)
        except Exception:
            pass

        db.session.delete(conversation)
        db.session.commit()

        # Safely remove physical files from upload dirs
        try:
            voice_dir_cfg = current_app.config.get("VOICE_UPLOAD_DIR")
            if voice_dir_cfg:
                voice_dir = Path(voice_dir_cfg).resolve()
                for fn in voice_filenames:
                    p = (voice_dir / fn).resolve()
                    if p.parent == voice_dir and p.is_file():
                        p.unlink(missing_ok=True)
        except Exception:
            pass

        try:
            image_dir_cfg = current_app.config.get("IMAGE_UPLOAD_DIR")
            if image_dir_cfg:
                image_dir = Path(image_dir_cfg).resolve()
                for fn in image_filenames:
                    p = (image_dir / fn).resolve()
                    if p.parent == image_dir and p.is_file():
                        p.unlink(missing_ok=True)
        except Exception:
            pass

        return {"deleted": True, "conversation_id": conversation_id, "action": "deleted"}, None, 200

    # Collaborator permanently deleting removes only their own participant access & private preferences
    if user is not None:
        ConversationParticipant.query.filter_by(
            conversation_id=conversation.id, user_id=user.id
        ).delete()
    if user is not None or guest_id:
        ConversationPreference.query.filter(
            ConversationPreference.conversation_id == conversation.id,
            _viewer_owner_filter(ConversationPreference, user=user, guest_id=guest_id),
        ).delete()
        ConversationFolderItem.query.filter(
            ConversationFolderItem.conversation_id == conversation.id,
            _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
        ).delete()

    db.session.commit()
    return {"deleted": True, "conversation_id": conversation_id, "action": "removed_participant"}, None, 200


def rename_conversation(
    conversation_id: int,
    new_title: str | None,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Rename a conversation if the viewer owns it cleanly with title validation."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"] or not access.get("can_rename"):
        return None, "You do not have permission to rename this conversation.", 403

    clean_title = " ".join((new_title or "").strip().split())
    if not clean_title:
        return None, "Conversation title cannot be empty.", 400
    if len(clean_title) > CONVERSATION_TITLE_MAX_LENGTH:
        return (
            None,
            f"Conversation title must be {CONVERSATION_TITLE_MAX_LENGTH} characters or fewer.",
            400,
        )

    conversation.title = clean_title
    conversation.updated_at = utc_now()
    db.session.commit()

    payload = conversation.to_dict(access=access)
    enrich_conversation_dict(payload, conversation.id, user=user, guest_id=guest_id)
    return payload, None, 200


def list_user_conversation_folders(
    user: User | None = None,
    guest_id: str | None = None,
) -> list[dict]:
    """List personal conversation folders with active authorized conversation counts."""
    if user is None and not guest_id:
        return []

    folders = (
        ConversationFolder.query.filter(
            _viewer_owner_filter(ConversationFolder, user=user, guest_id=guest_id)
        )
        .order_by(db.func.lower(ConversationFolder.name).asc(), ConversationFolder.id.asc())
        .all()
    )
    if not folders:
        return []

    auth_conv_ids = _filtered_authorized_conversations_query(
        user=user, guest_id=guest_id, status="active"
    ).with_entities(Conversation.id)
    counts_rows = (
        db.session.query(
            ConversationFolderItem.folder_id,
            db.func.count(db.distinct(ConversationFolderItem.conversation_id)),
        )
        .filter(
            ConversationFolderItem.folder_id.in_([f.id for f in folders]),
            ConversationFolderItem.conversation_id.in_(auth_conv_ids),
            _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
        )
        .group_by(ConversationFolderItem.folder_id)
        .all()
    )
    counts_map = {fid: cnt for fid, cnt in counts_rows}

    return [
        {
            "id": f.public_id,
            "name": f.name,
            "conversation_count": int(counts_map.get(f.id, 0)),
            "created_at": f.created_at.isoformat() if f.created_at else None,
            "updated_at": f.updated_at.isoformat() if f.updated_at else None,
        }
        for f in folders
    ]


def _serialize_folder(folder: ConversationFolder, user: User | None, guest_id: str | None) -> dict:
    """Serialize a single personal folder with accurate authorized count."""
    auth_conv_ids = _filtered_authorized_conversations_query(
        user=user, guest_id=guest_id, status="active"
    ).with_entities(Conversation.id)
    cnt = (
        db.session.query(db.func.count(db.distinct(ConversationFolderItem.conversation_id)))
        .filter(
            ConversationFolderItem.folder_id == folder.id,
            ConversationFolderItem.conversation_id.in_(auth_conv_ids),
            _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
        )
        .scalar()
        or 0
    )
    return {
        "id": folder.public_id,
        "name": folder.name,
        "conversation_count": int(cnt),
        "created_at": folder.created_at.isoformat() if folder.created_at else None,
        "updated_at": folder.updated_at.isoformat() if folder.updated_at else None,
    }


def create_conversation_folder(
    name: str | None,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Create a personal folder for the current user or guest session."""
    if user is None and not guest_id:
        return None, "Session could not be established.", 400

    clean_name, normalized = _normalize_folder_name(name)
    if not clean_name:
        return None, "Folder name cannot be empty.", 400
    if len(clean_name) > FOLDER_NAME_MAX_LENGTH:
        return (
            None,
            f"Folder name must be {FOLDER_NAME_MAX_LENGTH} characters or fewer.",
            400,
        )

    existing_count = ConversationFolder.query.filter(
        _viewer_owner_filter(ConversationFolder, user=user, guest_id=guest_id)
    ).count()
    if existing_count >= MAX_FOLDERS_PER_USER:
        return None, f"You can create at most {MAX_FOLDERS_PER_USER} folders.", 400

    dup = ConversationFolder.query.filter(
        _viewer_owner_filter(ConversationFolder, user=user, guest_id=guest_id),
        ConversationFolder.normalized_name == normalized,
    ).first()
    if dup is not None:
        return None, "A folder with that name already exists.", 409

    now = utc_now()
    folder = ConversationFolder(
        user_id=user.id if user is not None else None,
        guest_session_id=None if user is not None else guest_id,
        name=clean_name,
        normalized_name=normalized,
        created_at=now,
        updated_at=now,
    )
    db.session.add(folder)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return None, "A folder with that name already exists.", 409
    return _serialize_folder(folder, user=user, guest_id=guest_id), None, 201


def rename_conversation_folder(
    folder_public_id: str,
    new_name: str | None,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Rename a viewer-owned personal folder."""
    folder = ConversationFolder.query.filter_by(
        public_id=(folder_public_id or "").strip()
    ).first()
    if folder is None:
        return None, "Folder not found.", 404

    is_owner = (
        (user is not None and folder.user_id == user.id)
        or (user is None and bool(guest_id) and folder.user_id is None and folder.guest_session_id == guest_id)
    )
    if not is_owner:
        return None, "You do not have permission to rename this folder.", 403

    clean_name, normalized = _normalize_folder_name(new_name)
    if not clean_name:
        return None, "Folder name cannot be empty.", 400
    if len(clean_name) > FOLDER_NAME_MAX_LENGTH:
        return (
            None,
            f"Folder name must be {FOLDER_NAME_MAX_LENGTH} characters or fewer.",
            400,
        )

    dup = ConversationFolder.query.filter(
        _viewer_owner_filter(ConversationFolder, user=user, guest_id=guest_id),
        ConversationFolder.normalized_name == normalized,
        ConversationFolder.id != folder.id,
    ).first()
    if dup is not None:
        return None, "A folder with that name already exists.", 409

    folder.name = clean_name
    folder.normalized_name = normalized
    folder.updated_at = utc_now()
    db.session.commit()
    return _serialize_folder(folder, user=user, guest_id=guest_id), None, 200


def delete_conversation_folder(
    folder_public_id: str,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Delete a viewer-owned folder without deleting any conversations or messages."""
    folder = ConversationFolder.query.filter_by(
        public_id=(folder_public_id or "").strip()
    ).first()
    if folder is None:
        return None, "Folder not found.", 404

    is_owner = (
        (user is not None and folder.user_id == user.id)
        or (user is None and bool(guest_id) and folder.user_id is None and folder.guest_session_id == guest_id)
    )
    if not is_owner:
        return None, "You do not have permission to delete this folder.", 403

    pub_id = folder.public_id
    db.session.delete(folder)
    db.session.commit()
    return {"deleted": True, "id": pub_id}, None, 200


def move_conversation_to_folder(
    conversation_id: int,
    folder_public_id: str | None,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Assign an authorized conversation to one personal folder, or remove it if folder_id is empty."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to organize this conversation.", 403
    if user is None and not guest_id:
        return None, "Session could not be established.", 400

    clean_folder_id = (folder_public_id or "").strip()
    target_folder = None
    if clean_folder_id:
        target_folder = ConversationFolder.query.filter_by(
            public_id=clean_folder_id
        ).first()
        if target_folder is None:
            return None, "Folder not found.", 404
        is_folder_owner = (
            (user is not None and target_folder.user_id == user.id)
            or (
                user is None
                and bool(guest_id)
                and target_folder.user_id is None
                and target_folder.guest_session_id == guest_id
            )
        )
        if not is_folder_owner:
            return None, "You do not have permission to move conversations into this folder.", 403

    existing_item = ConversationFolderItem.query.filter(
        ConversationFolderItem.conversation_id == conversation.id,
        _viewer_owner_filter(ConversationFolderItem, user=user, guest_id=guest_id),
    ).first()

    now = utc_now()
    if target_folder is None:
        if existing_item is not None:
            db.session.delete(existing_item)
            db.session.commit()
    else:
        if existing_item is None:
            db.session.add(
                ConversationFolderItem(
                    folder_id=target_folder.id,
                    conversation_id=conversation.id,
                    user_id=user.id if user is not None else None,
                    guest_session_id=None if user is not None else guest_id,
                    created_at=now,
                    updated_at=now,
                )
            )
        else:
            existing_item.folder_id = target_folder.id
            existing_item.updated_at = now
        db.session.commit()

    payload = conversation.to_dict(access=access)
    enrich_conversation_dict(payload, conversation.id, user=user, guest_id=guest_id)
    return payload, None, 200


def _build_search_preview(raw_text: str | None, query: str, max_len: int = 150) -> str:
    """Extract a concise excerpt centered around the first match of query."""
    cleaned = " ".join((raw_text or "").strip().split())
    if not cleaned:
        return ""
    if len(cleaned) <= max_len:
        return cleaned
    lower_clean = cleaned.lower()
    lower_q = query.lower()
    idx = lower_clean.find(lower_q)
    if idx < 0:
        return f"{cleaned[: max_len - 3].rstrip()}..."
    half = max(20, (max_len - len(query)) // 2)
    start = max(0, idx - half)
    end = min(len(cleaned), start + max_len)
    if end - start < max_len:
        start = max(0, end - max_len)
    snippet = cleaned[start:end].strip()
    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(cleaned) else ""
    return f"{prefix}{snippet}{suffix}"


def search_authorized_conversations(
    query_text: str | None,
    user: User | None = None,
    guest_id: str | None = None,
    limit: int = SEARCH_DEFAULT_LIMIT,
    offset: int = 0,
    status: str = "active",
    favorites_only: bool = False,
    folder_public_id: str | None = None,
    unfiled_only: bool = False,
) -> tuple[dict | None, str | None, int]:
    """Search authorized conversation titles, user messages, and AI responses locally."""
    clean_q = " ".join((query_text or "").strip().split())
    clean_limit = max(1, min(int(limit or SEARCH_DEFAULT_LIMIT), SEARCH_MAX_LIMIT))
    clean_offset = max(0, int(offset or 0))

    if len(clean_q) > 200:
        return None, "Search query must be 200 characters or fewer.", 400

    if not clean_q:
        return (
            {
                "query": "",
                "results": [],
                "total_count": 0,
                "limit": clean_limit,
                "offset": clean_offset,
                "has_more": False,
            },
            None,
            200,
        )

    auth_conv_query = _filtered_authorized_conversations_query(
        user=user,
        guest_id=guest_id,
        status=status,
        favorites_only=favorites_only,
        folder_public_id=folder_public_id,
        unfiled_only=unfiled_only,
    )
    auth_conv_ids_subq = auth_conv_query.with_entities(Conversation.id)
    pattern = f"%{_escape_like(clean_q)}%"

    matching_msgs = (
        db.session.query(Message, Conversation, VoiceAttachment.transcript)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .outerjoin(VoiceAttachment, VoiceAttachment.message_id == Message.id)
        .filter(
            Conversation.id.in_(auth_conv_ids_subq),
            or_(
                Message.content.ilike(pattern, escape="\\"),
                VoiceAttachment.transcript.ilike(pattern, escape="\\"),
            ),
        )
        .order_by(Message.created_at.desc(), Message.id.desc())
        .all()
    )

    convs_with_msg_hits: set[int] = set()
    combined: list[tuple] = []
    for msg, conv, voice_transcript in matching_msgs:
        convs_with_msg_hits.add(conv.id)
        source_text = (
            voice_transcript
            if (voice_transcript and clean_q.lower() in voice_transcript.lower() and clean_q.lower() not in (msg.content or "").lower())
            else msg.content
        )
        ts = msg.created_at or conv.updated_at
        combined.append(
            (
                ts,
                1,
                msg.id,
                {
                    "conversation_id": conv.id,
                    "conversation_title": conv.title,
                    "message_id": msg.id,
                    "match_type": "message",
                    "role": msg.role,
                    "sender_name": msg.sender_name,
                    "preview_text": _build_search_preview(source_text, clean_q),
                    "timestamp": ts.isoformat() if ts else None,
                    "last_activity": format_relative_activity(ts),
                },
            )
        )

    matching_titles = (
        auth_conv_query.filter(Conversation.title.ilike(pattern, escape="\\"))
        .order_by(Conversation.updated_at.desc(), Conversation.id.desc())
        .all()
    )
    for conv in matching_titles:
        if conv.id in convs_with_msg_hits:
            continue
        ts = conv.updated_at or conv.created_at
        combined.append(
            (
                ts,
                2,
                conv.id,
                {
                    "conversation_id": conv.id,
                    "conversation_title": conv.title,
                    "message_id": None,
                    "match_type": "title",
                    "role": "title",
                    "sender_name": None,
                    "preview_text": f"Conversation title: {conv.title}",
                    "timestamp": ts.isoformat() if ts else None,
                    "last_activity": format_relative_activity(ts),
                },
            )
        )

    combined.sort(key=lambda entry: (entry[0] or utc_now(), entry[2]), reverse=True)
    total_count = len(combined)
    page_items = [entry[3] for entry in combined[clean_offset : clean_offset + clean_limit]]
    has_more = (clean_offset + len(page_items)) < total_count

    return (
        {
            "query": clean_q,
            "results": page_items,
            "total_count": total_count,
            "limit": clean_limit,
            "offset": clean_offset,
            "has_more": has_more,
        },
        None,
        200,
    )


def _build_safe_conversation_export_filename(title: str | None, ext: str) -> str:
    """Create a collision-safe, path-safe ASCII download filename from a conversation title."""
    raw_slug = re.sub(r"[^a-zA-Z0-9]+", "-", (title or "").strip().lower()).strip("-")
    slug = raw_slug[:60].strip("-") or "conversation"
    clean_ext = "md" if ext == "md" else "txt"
    return f"{slug}.{clean_ext}"


def _format_export_timestamp(dt) -> str:
    """Format a UTC datetime for human-readable export headers without leaking DB IDs."""
    if not dt:
        return "Unknown time"
    return dt.strftime("%Y-%m-%d %H:%M:%S UTC")


def _format_plain_text_body(content: str | None) -> str:
    """Format message text cleanly for .txt while keeping code blocks, lists, and links intact."""
    text = str(content or "").replace("\r\n", "\n").replace("\r", "\n")
    parts = re.split(r"(```[\s\S]*?```)", text)
    out_parts: list[str] = []
    for idx, part in enumerate(parts):
        if idx % 2 == 1:
            # Preserve fenced code blocks cleanly without altering syntax
            out_parts.append(part)
        else:
            # Convert Markdown links [label](https://url) -> label (https://url)
            converted = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r"\1 (\2)", part)
            out_parts.append(converted)
    return "".join(out_parts).strip()


def _format_export_message_body(msg: Message, fmt: str) -> str:
    """Render an authorized message body safely without internal DB IDs or storage paths."""
    if msg.voice_attachment is not None:
        lines = ["[Voice message]"]
        if msg.voice_attachment.transcript:
            lines.append(f"Transcript: {msg.voice_attachment.transcript.strip()}")
        return "\n".join(lines)

    if msg.image_attachment is not None:
        prompt = (msg.image_attachment.prompt or "").strip()
        return f"[Generated Image] Prompt: {prompt}" if prompt else "[Generated Image]"

    if fmt == "md":
        return str(msg.content or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    return _format_plain_text_body(msg.content)


def export_authorized_conversation(
    conversation_id: int,
    export_format: str = "md",
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[bytes | None, str | None, str | None, str | None, int]:
    """Export an authorized conversation as Markdown (.md) or Plain Text (.txt) without DB IDs or paths."""
    raw_fmt = (export_format or "md").strip().lower()
    if raw_fmt in ("md", "markdown"):
        fmt = "md"
        mimetype = "text/markdown; charset=utf-8"
    elif raw_fmt in ("txt", "text", "plain"):
        fmt = "txt"
        mimetype = "text/plain; charset=utf-8"
    else:
        return (
            None,
            None,
            None,
            "Unsupported export format. Choose 'md' or 'txt'.",
            400,
        )

    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, None, None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return (
            None,
            None,
            None,
            "You do not have permission to export this conversation.",
            403,
        )

    title = (conversation.title or "Untitled Conversation").strip()
    filename = _build_safe_conversation_export_filename(title, fmt)
    exported_at = _format_export_timestamp(utc_now())

    from sqlalchemy.orm import joinedload

    messages = (
        Message.query.options(
            joinedload(Message.sender),
            joinedload(Message.voice_attachment),
            joinedload(Message.image_attachment),
        )
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.asc(), Message.id.asc())
        .yield_per(200)
    )

    chunks: list[str] = []
    if fmt == "md":
        chunks.append(f"# {title}\n\n")
        chunks.append(f"- **Exported:** {exported_at}\n")
        if conversation.created_at:
            chunks.append(f"- **Created:** {_format_export_timestamp(conversation.created_at)}\n")
        chunks.append("\n---\n\n")
    else:
        chunks.append(f"{title}\n")
        chunks.append("=" * min(max(len(title), 12), 72) + "\n")
        chunks.append(f"Exported: {exported_at}\n")
        if conversation.created_at:
            chunks.append(f"Created: {_format_export_timestamp(conversation.created_at)}\n")
        chunks.append("-" * 60 + "\n\n")

    has_messages = False
    for msg in messages:
        has_messages = True
        if msg.role == "user":
            sender_label = msg.sender.display_name if msg.sender else (msg.sender_name or "")
            clean_sender = sender_label.strip()
            role_label = f"User ({clean_sender})" if clean_sender else "User"
        else:
            role_label = "AI Assistant"
        ts_label = _format_export_timestamp(msg.created_at)
        body = _format_export_message_body(msg, fmt)

        if fmt == "md":
            chunks.append(f"### {role_label} · {ts_label}\n\n{body}\n\n---\n\n")
        else:
            chunks.append(f"[{ts_label}] {role_label}:\n{body}\n\n" + ("-" * 40) + "\n\n")

    if not has_messages:
        chunks.append("_No messages in this conversation._\n" if fmt == "md" else "(No messages in this conversation.)\n")

    return "".join(chunks).encode("utf-8"), mimetype, filename, None, 200


CONVERSATION_INSTRUCTIONS_MAX_LENGTH = 2000

AI_INSTRUCTION_PRESETS = {
    "study_tutor": {
        "id": "study_tutor",
        "title": "Study Tutor",
        "description": "Explains concepts simply, uses analogies, and checks understanding.",
        "instructions": "You are an encouraging, patient study tutor. Break down complex concepts into simple steps, use analogies, and ask guiding questions to check my understanding before moving to the next concept.",
    },
    "coding_assistant": {
        "id": "coding_assistant",
        "title": "Coding Assistant",
        "description": "Provides clean, well-tested code with edge cases and best practices.",
        "instructions": "You are an expert senior software engineer. Provide clean, well-tested, production-ready code with concise explanations. Point out edge cases, best practices, and performance trade-offs.",
    },
    "interview_prep": {
        "id": "interview_prep",
        "title": "Interview Preparation",
        "description": "Conducts mock interviews and provides constructive feedback.",
        "instructions": "You are an experienced technical and behavioral interviewer. Conduct a realistic mock interview by asking one focused question at a time, evaluating my answer, giving constructive feedback, and then moving to the next question.",
    },
    "concise_answers": {
        "id": "concise_answers",
        "title": "Concise Answers",
        "description": "High-signal, direct answers without unnecessary preamble.",
        "instructions": "Provide direct, high-signal, concise answers. Avoid pleasantries, fluff, or excessive preamble. Use bullet points and code blocks where appropriate.",
    },
    "creative_writing": {
        "id": "creative_writing",
        "title": "Creative Writing",
        "description": "Imaginative writing partner with evocative imagery and style.",
        "instructions": "You are an imaginative creative writing partner and editor. Use evocative imagery, strong character voices, and engaging narrative prose. Offer compelling plot ideas and stylistic improvements.",
    },
}


def get_conversation_instructions(
    conversation_id: int,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Get active AI instructions and management permissions for a conversation."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to view instructions for this conversation.", 403

    can_manage = bool(access.get("can_manage_instructions"))
    payload = {
        "conversation_id": conversation.id,
        "instructions": conversation.system_instructions or "",
        "has_instructions": bool(conversation.system_instructions and conversation.system_instructions.strip()),
        "can_manage": can_manage,
        "presets": AI_INSTRUCTION_PRESETS,
    }
    return payload, None, 200


def set_conversation_instructions(
    conversation_id: int,
    instructions: str | None,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Set or clear custom AI instructions for a conversation (owner only)."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return None, "You do not have permission to modify this conversation.", 403
    if not access.get("can_manage_instructions"):
        return None, "Only the conversation owner can configure AI instructions.", 403

    raw = (instructions or "").strip()
    if raw:
        if len(raw) > CONVERSATION_INSTRUCTIONS_MAX_LENGTH:
            return (
                None,
                f"Instructions must be {CONVERSATION_INSTRUCTIONS_MAX_LENGTH:,} characters or fewer.",
                400,
            )
        conversation.system_instructions = raw
    else:
        conversation.system_instructions = None

    conversation.updated_at = utc_now()
    db.session.commit()

    payload = conversation.to_dict(access=access)
    enrich_conversation_dict(payload, conversation.id, user=user, guest_id=guest_id)
    return payload, None, 200


def clear_conversation_instructions(
    conversation_id: int,
    user: User | None = None,
    guest_id: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Clear custom AI instructions for a conversation (owner only)."""
    return set_conversation_instructions(
        conversation_id,
        instructions=None,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )


# ---------------------------------------------------------------------------
# Saved Messages / Personal Bookmarks & Notes
# ---------------------------------------------------------------------------

SAVED_MESSAGE_NOTE_MAX_LENGTH = 2000


def save_message(
    message_id: int,
    user: User | None = None,
    guest_id: str | None = None,
    note: str | None = None,
    share_token: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Bookmark a message and optionally record a personal note for the viewer."""
    if user is None and not guest_id:
        return None, "Session could not be established.", 400

    message = db.session.get(Message, message_id)
    if not message:
        return None, "Message not found.", 404

    conv = message.conversation
    if not conv:
        return None, "Conversation not found.", 404

    access = resolve_conversation_access(
        conv, user=user, guest_id=guest_id, share_token=share_token
    )
    if not access["allowed"]:
        return None, "You do not have permission to view or bookmark this message.", 403

    clean_note: str | None = None
    if note is not None:
        clean_note = note.strip()
        if len(clean_note) > SAVED_MESSAGE_NOTE_MAX_LENGTH:
            return (
                None,
                f"Note must be {SAVED_MESSAGE_NOTE_MAX_LENGTH:,} characters or fewer.",
                400,
            )

    saved = SavedMessage.query.filter(
        SavedMessage.message_id == message.id,
        _viewer_owner_filter(SavedMessage, user=user, guest_id=guest_id),
    ).first()

    now = utc_now()
    if saved:
        if clean_note is not None:
            saved.note = clean_note or None
        saved.updated_at = now
    else:
        saved = SavedMessage(
            message_id=message.id,
            user_id=user.id if user is not None else None,
            guest_session_id=None if user is not None else guest_id,
            note=clean_note or None,
            created_at=now,
            updated_at=now,
        )
        db.session.add(saved)

    db.session.commit()
    return saved.to_dict(viewer_user=user, viewer_guest_id=guest_id), None, 200


def unsave_message(
    message_id: int,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Remove a bookmarked message for the viewer."""
    if user is None and not guest_id:
        return None, "Session could not be established.", 400

    saved = SavedMessage.query.filter(
        SavedMessage.message_id == message_id,
        _viewer_owner_filter(SavedMessage, user=user, guest_id=guest_id),
    ).first()

    if saved:
        db.session.delete(saved)
        db.session.commit()

    return {"unsaved": True, "message_id": message_id}, None, 200


def update_saved_message_note(
    message_id: int,
    note: str | None,
    user: User | None = None,
    guest_id: str | None = None,
) -> tuple[dict | None, str | None, int]:
    """Update or clear the personal note on a bookmarked message."""
    if user is None and not guest_id:
        return None, "Session could not be established.", 400

    saved = SavedMessage.query.filter(
        SavedMessage.message_id == message_id,
        _viewer_owner_filter(SavedMessage, user=user, guest_id=guest_id),
    ).first()

    if not saved:
        return None, "Saved message not found.", 404

    clean_note = (note or "").strip()
    if len(clean_note) > SAVED_MESSAGE_NOTE_MAX_LENGTH:
        return (
            None,
            f"Note must be {SAVED_MESSAGE_NOTE_MAX_LENGTH:,} characters or fewer.",
            400,
        )

    saved.note = clean_note or None
    saved.updated_at = utc_now()
    db.session.commit()
    return saved.to_dict(viewer_user=user, viewer_guest_id=guest_id), None, 200


def list_saved_messages(
    user: User | None = None,
    guest_id: str | None = None,
    query: str | None = None,
    role: str | None = None,
    has_note: bool | None = None,
    sort: str = "newest",
    limit: int = 20,
    offset: int = 0,
) -> tuple[dict | None, str | None, int]:
    """Query, filter, and paginate the viewer's private saved messages and personal notes."""
    if user is None and not guest_id:
        return {
            "saved_messages": [],
            "total_count": 0,
            "limit": limit,
            "offset": offset,
            "has_more": False,
        }, None, 200

    limit = max(1, min(int(limit or 20), 100))
    offset = max(0, int(offset or 0))

    q = SavedMessage.query.filter(
        _viewer_owner_filter(SavedMessage, user=user, guest_id=guest_id)
    )
    q = q.join(Message, SavedMessage.message_id == Message.id)
    q = q.outerjoin(Conversation, Message.conversation_id == Conversation.id)

    clean_role = (role or "").strip().lower()
    if clean_role in ("user", "assistant"):
        q = q.filter(Message.role == clean_role)

    if has_note is True:
        q = q.filter(SavedMessage.note.isnot(None), SavedMessage.note != "")
    elif has_note is False:
        q = q.filter(or_(SavedMessage.note.is_(None), SavedMessage.note == ""))

    if query:
        clean_q = " ".join(query.strip().split())
        if clean_q:
            escaped = _escape_like(clean_q)
            pattern = f"%{escaped}%"
            q = q.filter(
                or_(
                    Message.content.ilike(pattern, escape="\\"),
                    SavedMessage.note.ilike(pattern, escape="\\"),
                    Conversation.title.ilike(pattern, escape="\\"),
                )
            )

    clean_sort = (sort or "newest").strip().lower()
    if clean_sort == "oldest":
        q = q.order_by(SavedMessage.created_at.asc(), SavedMessage.id.asc())
    else:
        q = q.order_by(SavedMessage.created_at.desc(), SavedMessage.id.desc())

    total_count = q.count()
    items = q.offset(offset).limit(limit).all()
    serialized = [item.to_dict(viewer_user=user, viewer_guest_id=guest_id) for item in items]

    return {
        "saved_messages": serialized,
        "total_count": total_count,
        "limit": limit,
        "offset": offset,
        "has_more": offset + len(serialized) < total_count,
    }, None, 200


def get_saved_messages_map_for_conversation(
    conversation_id: int,
    user: User | None = None,
    guest_id: str | None = None,
) -> dict[int, dict]:
    """Map message IDs in a conversation to viewer-private saved status and note."""
    if user is None and not guest_id:
        return {}

    subq = db.select(Message.id).where(Message.conversation_id == conversation_id)
    records = SavedMessage.query.filter(
        SavedMessage.message_id.in_(subq),
        _viewer_owner_filter(SavedMessage, user=user, guest_id=guest_id),
    ).all()

    return {
        r.message_id: {
            "is_saved": True,
            "note": r.note or "",
            "saved_id": r.id,
        }
        for r in records
    }
