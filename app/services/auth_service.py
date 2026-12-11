"""Authentication and session identity helpers for AI Circle."""

import re
import secrets

from flask import session

from app.extensions import db
from app.models.chat import (
    Conversation,
    ConversationFolder,
    ConversationFolderItem,
    ConversationParticipant,
    ConversationPreference,
    ImageCollection,
    ImageFavorite,
    Message,
    SavedMessage,
)
from app.models.user import AVATAR_COLORS, User, normalize_language

USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{3,32}$")


def get_current_user() -> User | None:
    """Return the logged-in User from the Flask session, or None."""
    user_id = session.get("user_id")
    if not user_id:
        return None
    return db.session.get(User, user_id)


def get_guest_session_id(create: bool = False) -> str | None:
    """Return the browser's guest session token, creating one if requested."""
    guest_id = session.get("guest_session_id")
    if not guest_id and create:
        guest_id = secrets.token_urlsafe(24)
        session["guest_session_id"] = guest_id
    return guest_id


def claim_guest_conversations(user: User) -> None:
    """Attach unowned guest-session conversations to a newly signed-in user."""
    guest_id = session.get("guest_session_id")
    if not guest_id:
        return

    guest_convs = Conversation.query.filter(
        Conversation.owner_id.is_(None),
        Conversation.guest_session_id == guest_id,
    ).all()

    for conv in guest_convs:
        conv.owner_id = user.id
        conv.guest_session_id = None
        existing = ConversationParticipant.query.filter_by(
            conversation_id=conv.id, user_id=user.id
        ).first()
        if not existing:
            db.session.add(
                ConversationParticipant(
                    conversation_id=conv.id,
                    user_id=user.id,
                    role="owner",
                    status="active",
                )
            )
        Message.query.filter(
            Message.conversation_id == conv.id,
            Message.role == "user",
            Message.sender_id.is_(None),
        ).update({"sender_id": user.id, "sender_name": user.display_name})

    guest_favs = ImageFavorite.query.filter(
        ImageFavorite.user_id.is_(None),
        ImageFavorite.guest_session_id == guest_id,
    ).all()
    for fav in guest_favs:
        already = ImageFavorite.query.filter_by(
            image_id=fav.image_id, user_id=user.id
        ).first()
        if already:
            db.session.delete(fav)
        else:
            fav.user_id = user.id
            fav.guest_session_id = None

    guest_collections = ImageCollection.query.filter(
        ImageCollection.user_id.is_(None),
        ImageCollection.guest_session_id == guest_id,
    ).all()
    for col in guest_collections:
        col.user_id = user.id
        col.guest_session_id = None

    guest_prefs = ConversationPreference.query.filter(
        ConversationPreference.user_id.is_(None),
        ConversationPreference.guest_session_id == guest_id,
    ).all()
    for pref in guest_prefs:
        existing_pref = ConversationPreference.query.filter_by(
            conversation_id=pref.conversation_id, user_id=user.id
        ).first()
        if existing_pref:
            if pref.is_pinned and not existing_pref.is_pinned:
                existing_pref.is_pinned = True
                existing_pref.pinned_at = pref.pinned_at
            if pref.is_favorite:
                existing_pref.is_favorite = True
            if pref.is_archived and not existing_pref.is_archived:
                existing_pref.is_archived = True
                existing_pref.archived_at = pref.archived_at
            if pref.is_trashed and not existing_pref.is_trashed:
                existing_pref.is_trashed = True
                existing_pref.trashed_at = pref.trashed_at
            db.session.delete(pref)
        else:
            pref.user_id = user.id
            pref.guest_session_id = None

    guest_folders = ConversationFolder.query.filter(
        ConversationFolder.user_id.is_(None),
        ConversationFolder.guest_session_id == guest_id,
    ).all()
    folder_remap: dict[int, int] = {}
    for folder in guest_folders:
        existing_folder = ConversationFolder.query.filter_by(
            user_id=user.id, normalized_name=folder.normalized_name
        ).first()
        if existing_folder:
            folder_remap[folder.id] = existing_folder.id
            ConversationFolderItem.query.filter_by(folder_id=folder.id).update(
                {"folder_id": existing_folder.id}
            )
            db.session.delete(folder)
        else:
            folder.user_id = user.id
            folder.guest_session_id = None

    guest_folder_items = ConversationFolderItem.query.filter(
        ConversationFolderItem.user_id.is_(None),
        ConversationFolderItem.guest_session_id == guest_id,
    ).all()
    for item in guest_folder_items:
        existing_item = ConversationFolderItem.query.filter_by(
            conversation_id=item.conversation_id, user_id=user.id
        ).first()
        if existing_item:
            db.session.delete(item)
        else:
            item.user_id = user.id
            item.guest_session_id = None

    guest_saved_messages = SavedMessage.query.filter(
        SavedMessage.user_id.is_(None),
        SavedMessage.guest_session_id == guest_id,
    ).all()
    for saved in guest_saved_messages:
        existing_saved = SavedMessage.query.filter_by(
            message_id=saved.message_id, user_id=user.id
        ).first()
        if existing_saved:
            if saved.note and not existing_saved.note:
                existing_saved.note = saved.note
            db.session.delete(saved)
        else:
            saved.user_id = user.id
            saved.guest_session_id = None

    db.session.commit()


def register_user(
    username: str,
    password: str,
    nickname: str | None = None,
    avatar_color: str = "purple",
    preferred_language: str | None = None,
) -> tuple[User | None, str | None]:
    """Validate and register a new user account."""
    clean_username = (username or "").strip().lower()
    if not USERNAME_PATTERN.match(clean_username):
        return (
            None,
            "Username must be 3-32 characters and use letters, numbers, underscores, or hyphens.",
        )

    if not password or len(password) < 6:
        return None, "Password must be at least 6 characters long."

    if User.query.filter_by(username=clean_username).first():
        return None, "That username is already taken."

    clean_nickname = (nickname or "").strip()[:60] or None
    color = avatar_color if avatar_color in AVATAR_COLORS else "purple"
    lang = normalize_language(preferred_language) or normalize_language(
        session.get("guest_preferred_language")
    ) or "English"

    user = User(
        username=clean_username,
        nickname=clean_nickname,
        avatar_color=color,
        preferred_language=lang,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return user, None


def authenticate_user(username: str, password: str) -> User | None:
    """Authenticate a user by username and password."""
    clean_username = (username or "").strip().lower()
    if not clean_username or not password:
        return None
    user = User.query.filter_by(username=clean_username).first()
    if user and user.check_password(password):
        return user
    return None
