"""Flask-SocketIO events for real-time collaborative conversations."""

from flask_socketio import emit, join_room, leave_room

from app.extensions import socketio
from app.services import (
    get_conversation,
    get_current_user,
    get_guest_session_id,
    resolve_conversation_access,
)


def conversation_room(conversation_id: int) -> str:
    """Return the Socket.IO room name for a conversation."""
    return f"conv_{conversation_id}"


@socketio.on("join_conversation")
def handle_join_conversation(data):
    """Authorize and subscribe a client socket to a conversation room."""
    payload = data or {}
    raw_id = payload.get("conversation_id")
    share_token = payload.get("share_token")

    try:
        conversation_id = int(raw_id)
    except (TypeError, ValueError):
        emit("room_error", {"error": "Invalid conversation identifier."})
        return

    conversation = get_conversation(conversation_id)
    if conversation is None:
        emit("room_error", {"error": "Conversation not found."})
        return

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        emit("room_error", {"error": "Access denied for this conversation room."})
        return

    join_room(conversation_room(conversation_id))
    emit("joined_conversation", {"conversation_id": conversation_id})


@socketio.on("leave_conversation")
def handle_leave_conversation(data):
    """Unsubscribe a client socket from a conversation room."""
    payload = data or {}
    try:
        conversation_id = int(payload.get("conversation_id"))
    except (TypeError, ValueError):
        return
    leave_room(conversation_room(conversation_id))
