"""Routes and JSON APIs for conversations, sharing permissions, and message editing."""

import math

from flask import Response, jsonify, redirect, render_template, request, send_file, url_for

from app.blueprints.chat import chat_bp
from app.blueprints.chat.socket_events import conversation_room
from app.blueprints.settings.routes import (
    get_effective_auto_translate,
    get_effective_language,
)
from app.extensions import socketio
from app.models.user import SUPPORTED_LANGUAGES, normalize_language
from app.services.ai_service import _sniff_generated_image_mime
from app.services import (
    AIConfigurationError,
    AIServiceError,
    VoiceValidationError,
    add_message,
    build_ai_conversation_history,
    clear_conversation_instructions,
    configure_share_link,
    create_conversation,
    create_conversation_folder,
    delete_conversation_folder,
    edit_user_message,
    enrich_conversation_dict,
    export_authorized_conversation,
    generate_ai_image,
    generate_ai_reply,
    get_cached_translations_for_conversation,
    get_conversation,
    get_conversation_instructions,
    get_current_user,
    get_guest_session_id,
    get_image_attachment_path,
    get_message,
    get_voice_attachment_path,
    is_ai_configured,
    is_viewer_own_message,
    list_organized_conversations,
    list_recent_conversations,
    list_saved_messages,
    list_user_conversation_folders,
    move_conversation_to_folder,
    permanently_delete_conversation,
    rename_conversation,
    rename_conversation_folder,
    resolve_conversation_access,
    revoke_participant_access,
    revoke_share_link,
    save_generated_image_message,
    save_message,
    save_voice_message,
    search_authorized_conversations,
    set_conversation_archive_status,
    set_conversation_instructions,
    set_conversation_preference,
    set_conversation_trash_status,
    transcribe_audio_bytes,
    translate_and_cache_message,
    unsave_message,
    update_saved_message_note,
    update_voice_transcript,
)


def _extract_share_token() -> str | None:
    """Read optional share token from query params, headers, form, or JSON body."""
    token = (
        request.args.get("share")
        or request.headers.get("X-Share-Token")
        or request.form.get("share_token")
    )
    if not token and request.is_json:
        body = request.get_json(silent=True) or {}
        token = body.get("share_token")
    return (token or "").strip() or None


@chat_bp.route("/<int:conversation_id>")
def view_conversation(conversation_id: int):
    """Render the workspace with an authorized conversation selected."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return redirect(url_for("main.index"))

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )

    if not access["allowed"]:
        return (
            render_template(
                "main/share_error.html",
                title="Private Conversation",
                message="You do not have permission to view this conversation.",
                show_login=user is None,
                next_url=url_for("chat.view_conversation", conversation_id=conversation_id),
            ),
            403,
        )

    recent_chats = list_organized_conversations(user=user, guest_id=guest_id)
    conversation_folders = list_user_conversation_folders(user=user, guest_id=guest_id)
    target_language = get_effective_language(user)
    auto_translate = get_effective_auto_translate(user)
    is_shared = bool(
        conversation.share_enabled
        or len([p for p in conversation.participants if p.status == "active"]) > 1
    )
    translations_map = (
        get_cached_translations_for_conversation(
            conversation,
            target_language=target_language,
            viewer_user=user,
            viewer_guest_id=guest_id,
        )
        if (auto_translate and is_shared)
        else {}
    )
    active_data = conversation.to_dict(
        include_messages=True,
        include_participants=True,
        viewer_user=user,
        viewer_guest_id=guest_id,
        access=access,
        translations_by_msg_id=translations_map,
    )
    enrich_conversation_dict(active_data, conversation.id, user=user, guest_id=guest_id)
    return render_template(
        "main/index.html",
        current_user_profile=user.to_public_dict() if user else None,
        preferred_language=target_language,
        auto_translate=auto_translate,
        supported_languages=list(SUPPORTED_LANGUAGES),
        recent_chats=recent_chats,
        conversation_folders=conversation_folders,
        active_conversation=active_data,
        share_token=share_token,
        ai_configured=is_ai_configured(),
    )


@chat_bp.route("/api/conversations", methods=["GET"])
def api_list_conversations():
    """Return conversations owned by or shared with the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    favorites_only = (request.args.get("favorites") or "").strip().lower() in ("1", "true", "yes")
    raw_folder = (request.args.get("folder") or "").strip()
    unfiled_only = raw_folder == "__unfiled__"
    folder_public_id = None if (not raw_folder or unfiled_only) else raw_folder
    status = (request.args.get("status") or "active").strip().lower()
    raw_limit = (request.args.get("limit") or "").strip()
    try:
        limit = int(raw_limit) if raw_limit else 60
    except ValueError:
        limit = 60

    conversations = list_organized_conversations(
        user=user,
        guest_id=guest_id,
        limit=limit,
        status=status,
        favorites_only=favorites_only,
        folder_public_id=folder_public_id,
        unfiled_only=unfiled_only,
    )
    folders = list_user_conversation_folders(user=user, guest_id=guest_id)
    return jsonify({"conversations": conversations, "folders": folders}), 200


@chat_bp.route("/api/conversations", methods=["POST"])
def api_create_conversation():
    """Create a new private conversation in SQLite and return it."""
    payload = request.get_json(silent=True) or {}
    title = payload.get("title") or "New Chat"
    model = payload.get("model") or "AI Model"

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    conversation = create_conversation(
        title=title,
        model=model,
        owner=user,
        guest_id=guest_id,
    )
    access = resolve_conversation_access(conversation, user=user, guest_id=guest_id)
    conv_data = conversation.to_dict(
        include_messages=True,
        include_participants=True,
        viewer_user=user,
        viewer_guest_id=guest_id,
        access=access,
    )
    enrich_conversation_dict(conv_data, conversation.id, user=user, guest_id=guest_id)
    return (
        jsonify(
            {
                "conversation": conv_data,
                "ai_configured": is_ai_configured(),
            }
        ),
        201,
    )


@chat_bp.route("/api/conversations/<int:conversation_id>", methods=["GET"])
def api_get_conversation(conversation_id: int):
    """Fetch an authorized conversation, participants, and saved message history."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to view this conversation."}), 403

    target_language = get_effective_language(user)
    auto_translate = get_effective_auto_translate(user)
    is_shared = bool(
        conversation.share_enabled
        or len([p for p in conversation.participants if p.status == "active"]) > 1
    )
    translations_map = (
        get_cached_translations_for_conversation(
            conversation,
            target_language=target_language,
            viewer_user=user,
            viewer_guest_id=guest_id,
        )
        if (auto_translate and is_shared)
        else {}
    )

    conv_data = conversation.to_dict(
        include_messages=True,
        include_participants=True,
        viewer_user=user,
        viewer_guest_id=guest_id,
        access=access,
        translations_by_msg_id=translations_map,
    )
    enrich_conversation_dict(conv_data, conversation.id, user=user, guest_id=guest_id)
    return (
        jsonify(
            {
                "conversation": conv_data,
                "ai_configured": is_ai_configured(),
            }
        ),
        200,
    )


@chat_bp.route("/api/conversations/<int:conversation_id>/messages", methods=["POST"])
def api_send_message(conversation_id: int):
    """Save a user message, broadcast in real time, and generate a Gemini reply."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to access this conversation."}), 403
    if not access["can_send"]:
        return jsonify({"error": "This conversation is read-only. You cannot send messages."}), 403

    payload = request.get_json(silent=True) or {}
    content = (payload.get("content") or "").strip()
    model_choice = (payload.get("model") or conversation.model or "AI Model").strip()

    if not content:
        return jsonify({"error": "Message content cannot be empty."}), 400

    user_message = add_message(
        conversation,
        role="user",
        content=content,
        model=model_choice,
        sender=user,
        sender_name=user.display_name if user else "Guest User",
    )

    room = conversation_room(conversation.id)
    user_msg_dict = user_message.to_dict(viewer_user=user, viewer_guest_id=guest_id)
    socketio.emit(
        "message_created",
        {
            "conversation_id": conversation.id,
            "conversation_title": conversation.title,
            "message": user_message.to_dict(),
        },
        to=room,
    )
    socketio.emit("ai_typing", {"conversation_id": conversation.id, "active": True}, to=room)

    assistant_message = None
    ai_error = None

    is_multi_user = conversation.share_enabled or len(
        [p for p in conversation.participants if p.status == "active"]
    ) > 1
    history = build_ai_conversation_history(conversation, is_multi_user=is_multi_user)

    target_language = get_effective_language(user)
    requester_name = user.display_name if (user and is_multi_user) else None

    try:
        reply_text, used_model = generate_ai_reply(
            history,
            model_choice=model_choice,
            preferred_language=target_language,
            requester_name=requester_name,
            custom_instructions=conversation.system_instructions,
        )
        assistant_message = add_message(
            conversation,
            role="assistant",
            content=reply_text,
            model=used_model,
        )
        socketio.emit(
            "message_created",
            {
                "conversation_id": conversation.id,
                "conversation_title": conversation.title,
                "message": assistant_message.to_dict(),
            },
            to=room,
        )
    except AIConfigurationError as exc:
        ai_error = {"code": "ai_not_configured", "message": str(exc)}
        socketio.emit(
            "ai_error",
            {"conversation_id": conversation.id, "error": ai_error},
            to=room,
        )
    except AIServiceError as exc:
        ai_error = {"code": "ai_request_failed", "message": str(exc)}
        socketio.emit(
            "ai_error",
            {"conversation_id": conversation.id, "error": ai_error},
            to=room,
        )
    finally:
        socketio.emit("ai_typing", {"conversation_id": conversation.id, "active": False}, to=room)

    return (
        jsonify(
            {
                "conversation": enrich_conversation_dict(
                    conversation.to_dict(
                        include_participants=True,
                        viewer_user=user,
                        viewer_guest_id=guest_id,
                        access=access,
                    ),
                    conversation.id,
                    user=user,
                    guest_id=guest_id,
                ),
                "user_message": user_msg_dict,
                "assistant_message": (
                    assistant_message.to_dict(viewer_user=user, viewer_guest_id=guest_id)
                    if assistant_message
                    else None
                ),
                "ai_error": ai_error,
            }
        ),
        201,
    )


@chat_bp.route(
    "/api/conversations/<int:conversation_id>/messages/<int:message_id>",
    methods=["PATCH"],
)
def api_edit_message(conversation_id: int, message_id: int):
    """Allow a participant to edit only their own user message."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"] or not access["can_edit_own"]:
        return jsonify({"error": "You do not have permission to edit messages here."}), 403

    message = get_message(conversation_id, message_id)
    if message is None:
        return jsonify({"error": "Message not found."}), 404

    is_own_message = False
    if message.role == "user":
        if user and message.sender_id == user.id:
            is_own_message = True
        elif (
            not user
            and message.sender_id is None
            and conversation.owner_id is None
            and (
                conversation.guest_session_id is None
                or conversation.guest_session_id == guest_id
            )
        ):
            is_own_message = True

    if not is_own_message:
        return jsonify({"error": "You can only edit your own messages."}), 403

    payload = request.get_json(silent=True) or {}
    new_content = (payload.get("content") or "").strip()
    if not new_content:
        return jsonify({"error": "Edited message content cannot be empty."}), 400

    updated = edit_user_message(message, new_content)
    socketio.emit(
        "message_updated",
        {
            "conversation_id": conversation.id,
            "message": updated.to_dict(),
        },
        to=conversation_room(conversation.id),
    )

    return (
        jsonify(
            {
                "message": updated.to_dict(viewer_user=user, viewer_guest_id=guest_id),
            }
        ),
        200,
    )


@chat_bp.route("/api/conversations/<int:conversation_id>/share", methods=["POST", "PATCH"])
def api_configure_share(conversation_id: int):
    """Enable sharing or change mode ('read_only' / 'collaborative') as owner."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    if user is None:
        return (
            jsonify(
                {
                    "error": "Please sign in or create an account to share conversations.",
                    "auth_required": True,
                }
            ),
            401,
        )

    access = resolve_conversation_access(conversation, user=user)
    if not access["allowed"] or not access["can_manage_share"]:
        return jsonify({"error": "Only the conversation owner can manage sharing."}), 403

    payload = request.get_json(silent=True) or {}
    mode = (payload.get("mode") or "").strip().lower()
    try:
        configure_share_link(conversation, mode)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    share_url = url_for("main.open_shared_conversation", share_token=conversation.share_token, _external=True)
    socketio.emit(
        "sharing_updated",
        {
            "conversation_id": conversation.id,
            "share_enabled": True,
            "share_mode": conversation.share_mode,
        },
        to=conversation_room(conversation.id),
    )

    return (
        jsonify(
            {
                "share_url": share_url,
                "share_token": conversation.share_token,
                "share_mode": conversation.share_mode,
                "conversation": conversation.to_dict(
                    include_participants=True,
                    viewer_user=user,
                    access=access,
                ),
            }
        ),
        200,
    )


@chat_bp.route("/api/conversations/<int:conversation_id>/share/revoke", methods=["POST"])
def api_revoke_share(conversation_id: int):
    """Revoke the active share link for a conversation."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    if user is None:
        return jsonify({"error": "Authentication required."}), 401

    access = resolve_conversation_access(conversation, user=user)
    if not access["allowed"] or not access["can_manage_share"]:
        return jsonify({"error": "Only the conversation owner can revoke the share link."}), 403

    revoke_share_link(conversation)
    socketio.emit(
        "sharing_updated",
        {
            "conversation_id": conversation.id,
            "share_enabled": False,
            "share_mode": None,
            "link_revoked": True,
        },
        to=conversation_room(conversation.id),
    )

    return (
        jsonify(
            {
                "conversation": conversation.to_dict(
                    include_participants=True,
                    viewer_user=user,
                    access=access,
                )
            }
        ),
        200,
    )


@chat_bp.route(
    "/api/conversations/<int:conversation_id>/participants/<public_id>/revoke",
    methods=["POST"],
)
def api_revoke_participant(conversation_id: int, public_id: str):
    """Revoke a specific collaborator's access to the conversation."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    if user is None:
        return jsonify({"error": "Authentication required."}), 401

    access = resolve_conversation_access(conversation, user=user)
    if not access["allowed"] or not access["can_manage_share"]:
        return jsonify({"error": "Only the conversation owner can manage participants."}), 403

    revoked = revoke_participant_access(conversation, public_id)
    if not revoked:
        return jsonify({"error": "Participant not found or cannot be revoked."}), 404

    socketio.emit(
        "sharing_updated",
        {
            "conversation_id": conversation.id,
            "revoked_public_id": public_id,
        },
        to=conversation_room(conversation.id),
    )

    return (
        jsonify(
            {
                "conversation": conversation.to_dict(
                    include_participants=True,
                    viewer_user=user,
                    access=access,
                )
            }
        ),
        200,
    )


@chat_bp.route(
    "/api/conversations/<int:conversation_id>/messages/<int:message_id>/translate",
    methods=["POST"],
)
def api_translate_message(conversation_id: int, message_id: int):
    """Translate an authorized message into the viewer's preferred language using cache."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to access this conversation."}), 403

    message = get_message(conversation_id, message_id)
    if message is None:
        return jsonify({"error": "Message not found."}), 404

    payload = request.get_json(silent=True) or {}
    requested_lang = payload.get("target_language")
    if requested_lang is not None:
        target_language = normalize_language(requested_lang)
        if not target_language:
            return jsonify({"error": "Unsupported target language."}), 400
    else:
        target_language = get_effective_language(user)

    if not payload.get("force") and is_viewer_own_message(
        message, viewer_user=user, viewer_guest_id=guest_id
    ):
        return (
            jsonify(
                {
                    "message_id": message.id,
                    "translation": None,
                    "skipped": True,
                    "reason": "own_message",
                    "cached": False,
                }
            ),
            200,
        )

    try:
        result = translate_and_cache_message(message, target_language=target_language)
        return (
            jsonify(
                {
                    "message_id": message.id,
                    "translation": result.get("translation"),
                    "skipped": bool(result.get("skipped")),
                    "reason": result.get("reason"),
                    "cached": bool(result.get("cached")),
                    "fallback": False,
                }
            ),
            200,
        )
    except (AIConfigurationError, AIServiceError) as exc:
        # Never block chat messaging or fail hard when translation fails or quota is hit
        return (
            jsonify(
                {
                    "message_id": message.id,
                    "translation": None,
                    "skipped": True,
                    "fallback": True,
                    "reason": "translation_unavailable",
                    "error": str(exc),
                }
            ),
            200,
        )


@chat_bp.route("/api/conversations/<int:conversation_id>/voice", methods=["POST"])
def api_upload_voice_message(conversation_id: int):
    """Validate, store, and broadcast a voice message for permitted senders."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to access this conversation."}), 403
    if not access["can_send"]:
        return jsonify({"error": "This conversation is read-only. You cannot send voice messages."}), 403

    audio_file = request.files.get("audio") or request.files.get("file")
    if audio_file is None:
        return jsonify({"error": "No audio file was provided."}), 400

    raw_duration = request.form.get("duration_seconds")
    duration_seconds = None
    if raw_duration not in (None, ""):
        try:
            parsed_duration = float(raw_duration)
            if math.isfinite(parsed_duration) and parsed_duration >= 0:
                duration_seconds = round(parsed_duration, 2)
        except (TypeError, ValueError):
            duration_seconds = None

    model_choice = (request.form.get("model") or conversation.model or "AI Model").strip()

    try:
        voice_message = save_voice_message(
            conversation,
            file_storage=audio_file,
            sender=user,
            sender_name=user.display_name if user else "Guest User",
            duration_seconds=duration_seconds,
            model=model_choice,
        )
    except VoiceValidationError as exc:
        return jsonify({"error": str(exc)}), exc.status_code

    room = conversation_room(conversation.id)
    socketio.emit(
        "message_created",
        {
            "conversation_id": conversation.id,
            "conversation_title": conversation.title,
            "message": voice_message.to_dict(),
        },
        to=room,
    )
    socketio.emit("ai_typing", {"conversation_id": conversation.id, "active": True}, to=room)

    attachment = voice_message.voice_attachment
    target_language = get_effective_language(user)
    is_multi_user = conversation.share_enabled or len(
        [p for p in conversation.participants if p.status == "active"]
    ) > 1
    requester_name = user.display_name if (user and is_multi_user) else None

    assistant_message = None
    transcript_error = None
    ai_error = None

    try:
        if attachment is None:
            raise AIServiceError("Voice attachment record is missing.")

        _, audio_path = get_voice_attachment_path(conversation.id, attachment.token)
        if audio_path is None:
            raise AIServiceError("Saved voice audio file could not be read for transcription.")

        transcription = transcribe_audio_bytes(
            audio_path.read_bytes(),
            attachment.mime_type,
        )
        update_voice_transcript(
            attachment,
            transcript=transcription["transcript"],
            transcript_language=transcription.get("language"),
        )

        socketio.emit(
            "message_updated",
            {
                "conversation_id": conversation.id,
                "conversation_title": conversation.title,
                "message": voice_message.to_dict(),
            },
            to=room,
        )

        history = build_ai_conversation_history(conversation, is_multi_user=is_multi_user)
        try:
            reply_text, used_model = generate_ai_reply(
                history,
                model_choice=model_choice,
                preferred_language=target_language,
                requester_name=requester_name,
                custom_instructions=conversation.system_instructions,
            )
            assistant_message = add_message(
                conversation,
                role="assistant",
                content=reply_text,
                model=used_model,
            )
            socketio.emit(
                "message_created",
                {
                    "conversation_id": conversation.id,
                    "conversation_title": conversation.title,
                    "message": assistant_message.to_dict(),
                },
                to=room,
            )
        except AIConfigurationError as exc:
            ai_error = {"code": "ai_not_configured", "message": str(exc)}
            socketio.emit("ai_error", {"conversation_id": conversation.id, "error": ai_error}, to=room)
        except AIServiceError as exc:
            ai_error = {"code": "ai_request_failed", "message": str(exc)}
            socketio.emit("ai_error", {"conversation_id": conversation.id, "error": ai_error}, to=room)
    except AIConfigurationError as exc:
        transcript_error = {"code": "ai_not_configured", "message": str(exc)}
        socketio.emit("ai_error", {"conversation_id": conversation.id, "error": transcript_error}, to=room)
    except AIServiceError as exc:
        transcript_error = {"code": "transcription_failed", "message": str(exc)}
        socketio.emit("ai_error", {"conversation_id": conversation.id, "error": transcript_error}, to=room)
    finally:
        socketio.emit("ai_typing", {"conversation_id": conversation.id, "active": False}, to=room)

    return (
        jsonify(
            {
                "conversation": enrich_conversation_dict(
                    conversation.to_dict(
                        include_participants=True,
                        viewer_user=user,
                        viewer_guest_id=guest_id,
                        access=access,
                    ),
                    conversation.id,
                    user=user,
                    guest_id=guest_id,
                ),
                "message": voice_message.to_dict(viewer_user=user, viewer_guest_id=guest_id),
                "assistant_message": (
                    assistant_message.to_dict(viewer_user=user, viewer_guest_id=guest_id)
                    if assistant_message
                    else None
                ),
                "transcript_error": transcript_error,
                "ai_error": ai_error,
            }
        ),
        201,
    )


@chat_bp.route("/api/conversations/<int:conversation_id>/audio/<token>", methods=["GET"])
def api_stream_voice_audio(conversation_id: int, token: str):
    """Stream a stored voice message with permission checks and HTTP Range support."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to access this audio."}), 403

    attachment, file_path = get_voice_attachment_path(conversation_id, token)
    if attachment is None or file_path is None:
        return jsonify({"error": "Voice attachment not found."}), 404

    response = send_file(
        file_path,
        mimetype=attachment.mime_type,
        conditional=True,
    )
    response.headers["Accept-Ranges"] = "bytes"
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@chat_bp.route("/api/conversations/<int:conversation_id>/images", methods=["POST"])
def api_generate_image(conversation_id: int):
    """Save the user's image prompt, generate an AI image, and persist it privately."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to access this conversation."}), 403
    if not access["can_send"]:
        return jsonify({"error": "This conversation is read-only. You cannot generate images."}), 403

    uploaded_image = request.files.get("image")
    if uploaded_image is not None:
        prompt = (request.form.get("prompt") or request.form.get("content") or "").strip()
        model_choice = (request.form.get("model") or "Puter AI Image").strip()
    else:
        payload = request.get_json(silent=True) or {}
        prompt = (payload.get("prompt") or payload.get("content") or "").strip()
        model_choice = (payload.get("model") or conversation.model or "AI Model").strip()

    if not prompt:
        return jsonify({"error": "Image description cannot be empty."}), 400
    if len(prompt) > 1000:
        return jsonify({"error": "Image description must be 1000 characters or fewer."}), 400

    uploaded_bytes = b""
    uploaded_mime = ""
    if uploaded_image is not None:
        max_image_bytes = 15 * 1024 * 1024
        uploaded_bytes = uploaded_image.read(max_image_bytes + 1)
        if not uploaded_bytes:
            return jsonify({"error": "Generated image payload is empty."}), 400
        if len(uploaded_bytes) > max_image_bytes:
            return jsonify({"error": "Generated image exceeds the 15 MB size limit."}), 413
        uploaded_mime = _sniff_generated_image_mime(
            uploaded_bytes,
            uploaded_image.mimetype,
            allow_declared_fallback=False,
        )
        if not uploaded_mime:
            return jsonify({"error": "Unsupported image format. Only PNG, JPEG, and WEBP are allowed."}), 400

    user_message = add_message(
        conversation,
        role="user",
        content=prompt,
        model=model_choice,
        sender=user,
        sender_name=user.display_name if user else "Guest User",
    )

    room = conversation_room(conversation.id)
    user_msg_dict = user_message.to_dict(viewer_user=user, viewer_guest_id=guest_id)
    socketio.emit(
        "message_created",
        {
            "conversation_id": conversation.id,
            "conversation_title": conversation.title,
            "message": user_message.to_dict(),
        },
        to=room,
    )

    assistant_message = None
    ai_error = None

    if uploaded_image is not None:
        assistant_message = save_generated_image_message(
            conversation,
            prompt=prompt,
            image_bytes=uploaded_bytes,
            mime_type=uploaded_mime,
            caption_text=f"Generated image: {prompt}",
            model_used=model_choice or "Puter AI Image",
        )
        socketio.emit(
            "message_created",
            {
                "conversation_id": conversation.id,
                "conversation_title": conversation.title,
                "message": assistant_message.to_dict(),
            },
            to=room,
        )
    else:
        socketio.emit("ai_typing", {"conversation_id": conversation.id, "active": True}, to=room)
        try:
            image_bytes, mime_type, caption_text, used_model = generate_ai_image(prompt)
            assistant_message = save_generated_image_message(
                conversation,
                prompt=prompt,
                image_bytes=image_bytes,
                mime_type=mime_type,
                caption_text=caption_text,
                model_used=used_model,
            )
            socketio.emit(
                "message_created",
                {
                    "conversation_id": conversation.id,
                    "conversation_title": conversation.title,
                    "message": assistant_message.to_dict(),
                },
                to=room,
            )
        except AIConfigurationError as exc:
            ai_error = {"code": "ai_not_configured", "message": str(exc)}
            socketio.emit(
                "ai_error",
                {"conversation_id": conversation.id, "error": ai_error},
                to=room,
            )
        except AIServiceError as exc:
            ai_error = {"code": "image_generation_failed", "message": str(exc)}
            socketio.emit(
                "ai_error",
                {"conversation_id": conversation.id, "error": ai_error},
                to=room,
            )
        finally:
            socketio.emit("ai_typing", {"conversation_id": conversation.id, "active": False}, to=room)

    return (
        jsonify(
            {
                "conversation": enrich_conversation_dict(
                    conversation.to_dict(
                        include_participants=True,
                        viewer_user=user,
                        viewer_guest_id=guest_id,
                        access=access,
                    ),
                    conversation.id,
                    user=user,
                    guest_id=guest_id,
                ),
                "user_message": user_msg_dict,
                "assistant_message": (
                    assistant_message.to_dict(viewer_user=user, viewer_guest_id=guest_id)
                    if assistant_message
                    else None
                ),
                "ai_error": ai_error,
            }
        ),
        201,
    )


@chat_bp.route("/api/conversations/<int:conversation_id>/images/<token>", methods=["GET"])
def api_serve_generated_image(conversation_id: int, token: str):
    """Serve or download a stored AI-generated image with permission verification."""
    conversation = get_conversation(conversation_id)
    if conversation is None:
        return jsonify({"error": "Conversation not found."}), 404

    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=False,
    )
    if not access["allowed"]:
        return jsonify({"error": "You do not have permission to access this image."}), 403

    attachment, file_path = get_image_attachment_path(conversation_id, token)
    if attachment is None or file_path is None:
        return jsonify({"error": "Generated image not found."}), 404

    wants_download = (request.args.get("download") or "").strip().lower() in ("1", "true", "yes")
    download_ext = file_path.suffix or ".png"
    response = send_file(
        file_path,
        mimetype=attachment.mime_type,
        as_attachment=wants_download,
        download_name=f"ai-circle-image-{token[:8]}{download_ext}" if wants_download else None,
        conditional=True,
    )
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@chat_bp.route("/api/search", methods=["GET"])
def api_search_conversations():
    """Search conversation titles, user messages, and AI responses authorized for the viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    query_text = request.args.get("q") or ""
    raw_limit = (request.args.get("limit") or "").strip()
    raw_offset = (request.args.get("offset") or "").strip()
    try:
        limit = int(raw_limit) if raw_limit else 20
    except ValueError:
        limit = 20
    try:
        offset = int(raw_offset) if raw_offset else 0
    except ValueError:
        offset = 0

    favorites_only = (request.args.get("favorites") or "").strip().lower() in ("1", "true", "yes")
    raw_folder = (request.args.get("folder") or "").strip()
    unfiled_only = raw_folder == "__unfiled__"
    folder_public_id = None if (not raw_folder or unfiled_only) else raw_folder

    result, err, status = search_authorized_conversations(
        query_text=query_text,
        user=user,
        guest_id=guest_id,
        limit=limit,
        offset=offset,
        favorites_only=favorites_only,
        folder_public_id=folder_public_id,
        unfiled_only=unfiled_only,
    )
    if err:
        return jsonify({"error": err}), status
    response = jsonify(result)
    response.headers["Cache-Control"] = "private, no-store"
    return response, 200


@chat_bp.route("/api/conversations/<int:conversation_id>/rename", methods=["PATCH", "POST"])
def api_rename_conversation(conversation_id: int):
    """Rename an authorized conversation owned by the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    payload = request.get_json(silent=True) or {}
    new_title = payload.get("title") if isinstance(payload, dict) else ""

    updated, err, status = rename_conversation(
        conversation_id=conversation_id,
        new_title=new_title,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status

    socketio.emit(
        "conversation_renamed",
        {"conversation_id": conversation_id, "title": updated["title"]},
        to=conversation_room(conversation_id),
    )
    return jsonify({"conversation": updated}), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/preferences", methods=["POST", "PUT", "PATCH"])
def api_update_conversation_preferences(conversation_id: int):
    """Update viewer-private pin and favorite preferences for an authorized conversation."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    share_token = _extract_share_token()
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload."}), 400

    is_pinned = payload.get("is_pinned") if "is_pinned" in payload else None
    is_favorite = payload.get("is_favorite") if "is_favorite" in payload else None
    is_archived = payload.get("is_archived") if "is_archived" in payload else None
    is_trashed = payload.get("is_trashed") if "is_trashed" in payload else None
    if is_pinned is None and is_favorite is None and is_archived is None and is_trashed is None:
        return jsonify({"error": "Provide is_pinned, is_favorite, is_archived, or is_trashed to update."}), 400

    updated, err, status = set_conversation_preference(
        conversation_id=conversation_id,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        is_pinned=is_pinned,
        is_favorite=is_favorite,
        is_archived=is_archived,
        is_trashed=is_trashed,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"conversation": updated}), 200


@chat_bp.route("/api/folders", methods=["GET"])
def api_list_conversation_folders():
    """List personal conversation folders owned by the current user/session."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    folders = list_user_conversation_folders(user=user, guest_id=guest_id)
    return jsonify({"folders": folders}), 200


@chat_bp.route("/api/folders", methods=["POST"])
def api_create_conversation_folder():
    """Create a personal conversation folder."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    payload = request.get_json(silent=True) or {}
    name = payload.get("name") if isinstance(payload, dict) else ""

    folder, err, status = create_conversation_folder(
        name=name, user=user, guest_id=guest_id
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"folder": folder}), 201


@chat_bp.route("/api/folders/<public_id>", methods=["PATCH"])
def api_rename_conversation_folder(public_id: str):
    """Rename a personal conversation folder."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    payload = request.get_json(silent=True) or {}
    name = payload.get("name") if isinstance(payload, dict) else ""

    folder, err, status = rename_conversation_folder(
        folder_public_id=public_id,
        new_name=name,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"folder": folder}), 200


@chat_bp.route("/api/folders/<public_id>", methods=["DELETE"])
def api_delete_conversation_folder(public_id: str):
    """Delete a personal conversation folder without deleting conversations or messages."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    result, err, status = delete_conversation_folder(
        folder_public_id=public_id,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(result), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/folder", methods=["POST", "PUT"])
def api_move_conversation_folder(conversation_id: int):
    """Assign an authorized conversation to a personal folder or remove it from its folder."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    share_token = _extract_share_token()
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload."}), 400

    updated, err, status = move_conversation_to_folder(
        conversation_id=conversation_id,
        folder_public_id=payload.get("folder_id"),
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"conversation": updated}), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/export", methods=["GET"])
def api_export_conversation(conversation_id: int):
    """Download an authorized conversation formatted as Markdown (.md) or Plain Text (.txt)."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()
    fmt = (request.args.get("format") or "md").strip().lower()

    content, mimetype, filename, err, status = export_authorized_conversation(
        conversation_id=conversation_id,
        export_format=fmt,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status

    response = Response(content, status=200, mimetype=mimetype)
    response.headers["Content-Disposition"] = f'attachment; filename="{filename}"'
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@chat_bp.route("/api/conversations/<int:conversation_id>/archive", methods=["POST"])
def api_archive_conversation(conversation_id: int):
    """Archive or restore an authorized conversation for the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    share_token = _extract_share_token()
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload."}), 400
    archived = bool(payload.get("archived", True))

    updated, err, status = set_conversation_archive_status(
        conversation_id=conversation_id,
        archived=archived,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"conversation": updated}), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/trash", methods=["POST"])
def api_trash_conversation(conversation_id: int):
    """Move an authorized conversation to Trash or restore it for the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    share_token = _extract_share_token()
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload."}), 400
    trashed = bool(payload.get("trashed", True))

    updated, err, status = set_conversation_trash_status(
        conversation_id=conversation_id,
        trashed=trashed,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"conversation": updated}), 200


@chat_bp.route("/api/conversations/<int:conversation_id>", methods=["DELETE"])
def api_delete_conversation(conversation_id: int):
    """Permanently delete an authorized conversation or revoke viewer access."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()

    result, err, status = permanently_delete_conversation(
        conversation_id=conversation_id,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(result), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/instructions", methods=["GET"])
def api_get_conversation_instructions(conversation_id: int):
    """Retrieve custom AI instructions for a conversation."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()

    payload, err, status = get_conversation_instructions(
        conversation_id=conversation_id,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(payload), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/instructions", methods=["POST", "PUT"])
def api_update_conversation_instructions(conversation_id: int):
    """Set custom AI instructions for a conversation (owner only)."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()

    data = request.get_json(silent=True) or {}
    instructions = data.get("instructions")

    payload, err, status = set_conversation_instructions(
        conversation_id=conversation_id,
        instructions=instructions,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status

    room = f"conversation_{conversation_id}"
    socketio.emit(
        "conversation_instructions_updated",
        {
            "conversation_id": conversation_id,
            "has_system_instructions": payload.get("has_system_instructions", False),
            "system_instructions": payload.get("system_instructions", ""),
        },
        to=room,
    )
    return jsonify({"conversation": payload}), 200


@chat_bp.route("/api/conversations/<int:conversation_id>/instructions", methods=["DELETE"])
def api_delete_conversation_instructions(conversation_id: int):
    """Clear custom AI instructions for a conversation (owner only)."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    share_token = _extract_share_token()

    payload, err, status = clear_conversation_instructions(
        conversation_id=conversation_id,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status

    room = f"conversation_{conversation_id}"
    socketio.emit(
        "conversation_instructions_updated",
        {
            "conversation_id": conversation_id,
            "has_system_instructions": False,
            "system_instructions": "",
        },
        to=room,
    )
    return jsonify({"conversation": payload}), 200


# ---------------------------------------------------------------------------
# Saved Messages / Personal Bookmarks Endpoints
# ---------------------------------------------------------------------------


@chat_bp.route("/api/saved-messages", methods=["GET"])
def api_list_saved_messages():
    """List, filter, and search the viewer's private bookmarked messages."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)

    q = request.args.get("q")
    role = request.args.get("role")
    has_note_raw = request.args.get("has_note")
    has_note = None
    if has_note_raw is not None:
        if has_note_raw.lower() in ("true", "1", "yes"):
            has_note = True
        elif has_note_raw.lower() in ("false", "0", "no"):
            has_note = False

    sort = request.args.get("sort", "newest")
    limit = request.args.get("limit", 20, type=int)
    offset = request.args.get("offset", 0, type=int)

    result, err, status = list_saved_messages(
        user=user,
        guest_id=guest_id,
        query=q,
        role=role,
        has_note=has_note,
        sort=sort,
        limit=limit,
        offset=offset,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(result), 200


@chat_bp.route("/api/messages/<int:message_id>/save", methods=["POST"])
def api_save_message(message_id: int):
    """Save/bookmark a message and optionally record a personal note."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    share_token = _extract_share_token()

    body = request.get_json(silent=True) or {}
    note = body.get("note")

    saved, err, status = save_message(
        message_id=message_id,
        user=user,
        guest_id=guest_id,
        note=note,
        share_token=share_token,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"saved_message": saved}), 200


@chat_bp.route("/api/messages/<int:message_id>/save", methods=["DELETE"])
def api_unsave_message(message_id: int):
    """Unsave/remove bookmark for a message."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)

    res, err, status = unsave_message(
        message_id=message_id,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(res), 200


@chat_bp.route("/api/messages/<int:message_id>/save/note", methods=["PATCH", "PUT"])
def api_update_saved_message_note(message_id: int):
    """Update personal note for a saved message."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)

    body = request.get_json(silent=True) or {}
    note = body.get("note")

    saved, err, status = update_saved_message_note(
        message_id=message_id,
        note=note,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"saved_message": saved}), 200

