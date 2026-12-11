"""User settings, language preference, and auto-translation routes for AI Circle."""

from flask import Response, jsonify, request, session

from app.blueprints.settings import settings_bp
from app.extensions import db
from app.models.user import SUPPORTED_LANGUAGES, normalize_language
from app.services import (
    VoiceCloningConfigError,
    VoiceCloningServiceError,
    VoiceValidationError,
    create_custom_voice,
    delete_custom_voice,
    get_active_cloning_provider_name,
    get_current_user,
    get_guest_session_id,
    get_owned_custom_voice,
    is_voice_cloning_configured,
    list_custom_voices,
    synthesize_with_custom_voice,
)


def get_effective_language(user=None) -> str:
    """Return the active preferred language for the user or guest session."""
    if user is not None and user.preferred_language:
        return user.preferred_language
    guest_lang = normalize_language(session.get("guest_preferred_language"))
    return guest_lang or "English"


def get_effective_auto_translate(user=None) -> bool:
    """Return whether automatic message translation is enabled for the viewer."""
    if user is not None:
        return bool(user.auto_translate)
    val = session.get("guest_auto_translate")
    if val is None:
        return True
    return bool(val)


@settings_bp.route("/api/preferences", methods=["GET"])
def api_get_preferences():
    """Return the viewer's saved language and auto-translation preferences."""
    user = get_current_user()
    return (
        jsonify(
            {
                "preferred_language": get_effective_language(user),
                "auto_translate": get_effective_auto_translate(user),
                "supported_languages": list(SUPPORTED_LANGUAGES),
                "authenticated": user is not None,
            }
        ),
        200,
    )


@settings_bp.route("/api/preferences", methods=["POST", "PATCH"])
def api_update_preferences():
    """Persist preferred language and/or auto-translate preference."""
    payload = request.get_json(silent=True) or {}
    user = get_current_user()

    updated_lang = None
    if "preferred_language" in payload:
        normalized = normalize_language(payload.get("preferred_language"))
        if not normalized:
            return (
                jsonify(
                    {
                        "error": "Unsupported language selected.",
                        "supported_languages": list(SUPPORTED_LANGUAGES),
                    }
                ),
                400,
            )
        updated_lang = normalized

    updated_auto_translate = None
    if "auto_translate" in payload:
        raw_val = payload.get("auto_translate")
        if not isinstance(raw_val, bool):
            return jsonify({"error": "auto_translate must be a boolean."}), 400
        updated_auto_translate = raw_val

    if updated_lang is None and updated_auto_translate is None:
        return jsonify({"error": "No valid preference fields provided."}), 400

    if user is not None:
        if updated_lang is not None:
            user.preferred_language = updated_lang
        if updated_auto_translate is not None:
            user.auto_translate = updated_auto_translate
        db.session.commit()
    else:
        if updated_lang is not None:
            session["guest_preferred_language"] = updated_lang
        if updated_auto_translate is not None:
            session["guest_auto_translate"] = updated_auto_translate

    return (
        jsonify(
            {
                "preferred_language": get_effective_language(user),
                "auto_translate": get_effective_auto_translate(user),
                "user": user.to_public_dict() if user else None,
                "authenticated": user is not None,
            }
        ),
        200,
    )


def _parse_bool_form_flag(raw_value) -> bool:
    if isinstance(raw_value, bool):
        return raw_value
    return str(raw_value or "").strip().lower() in {"1", "true", "yes", "on"}


@settings_bp.route("/api/custom-voices", methods=["GET"])
def api_list_custom_voices():
    """Return custom voices owned strictly by the current user or guest session."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    voices = [v.to_dict() for v in list_custom_voices(owner=user, guest_id=guest_id)]
    return (
        jsonify(
            {
                "voices": voices,
                "cloning_configured": is_voice_cloning_configured(),
                "provider": get_active_cloning_provider_name(),
            }
        ),
        200,
    )


@settings_bp.route("/api/custom-voices", methods=["POST"])
def api_create_custom_voice():
    """Validate speaker consent & audio sample, clone via Cartesia, and save custom voice."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)

    audio_file = request.files.get("audio") or request.files.get("file")
    name = request.form.get("name") or ""
    consent_confirmed = _parse_bool_form_flag(request.form.get("consent_confirmed"))

    try:
        custom_voice = create_custom_voice(
            name=name,
            file_storage=audio_file,
            consent_confirmed=consent_confirmed,
            owner=user,
            guest_id=guest_id,
        )
    except VoiceValidationError as exc:
        return jsonify({"error": str(exc)}), exc.status_code
    except VoiceCloningConfigError as exc:
        return jsonify({"error": str(exc), "cloning_configured": False}), exc.status_code
    except VoiceCloningServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code

    return jsonify({"voice": custom_voice.to_dict()}), 201


@settings_bp.route("/api/custom-voices/<public_id>/speak", methods=["POST"])
def api_speak_custom_voice(public_id: str):
    """Synthesize speech (preview or AI reply) using the owner's custom cloned voice."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    voice, is_owner = get_owned_custom_voice(public_id, owner=user, guest_id=guest_id)
    if voice is None:
        return jsonify({"error": "Custom voice not found."}), 404
    if not is_owner:
        return jsonify({"error": "You do not have permission to use this custom voice."}), 403

    payload = request.get_json(silent=True) or {}
    text = payload.get("text")
    language = payload.get("language")

    try:
        audio_bytes, mime_type = synthesize_with_custom_voice(
            voice,
            text=text,
            language=language,
        )
    except VoiceCloningConfigError as exc:
        return jsonify({"error": str(exc), "cloning_configured": False}), exc.status_code
    except VoiceCloningServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code

    return Response(
        audio_bytes,
        status=200,
        mimetype=mime_type,
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@settings_bp.route("/api/custom-voices/<public_id>", methods=["DELETE"])
def api_delete_custom_voice(public_id: str):
    """Delete an owner's custom cloned voice, provider clone, and local audio sample."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    voice, is_owner = get_owned_custom_voice(public_id, owner=user, guest_id=guest_id)
    if voice is None:
        return jsonify({"error": "Custom voice not found."}), 404
    if not is_owner:
        return jsonify({"error": "You do not have permission to delete this custom voice."}), 403

    try:
        delete_custom_voice(voice)
    except VoiceCloningServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code

    return jsonify({"deleted": True, "public_id": public_id}), 200
