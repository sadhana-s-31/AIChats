"""Routes for the main blueprint and shared conversation entry links."""

from flask import Response, jsonify, redirect, render_template, request, url_for

from app.blueprints.main import main_bp
from app.blueprints.settings.routes import (
    get_effective_auto_translate,
    get_effective_language,
)
from app.models.user import SUPPORTED_LANGUAGES
from app.services import (
    add_tag_to_image,
    build_authorized_images_zip,
    count_viewer_archived_images,
    create_image_collection,
    delete_image_collection,
    delete_image_tag,
    enrich_conversation_dict,
    export_authorized_library_metadata,
    find_authorized_duplicate_image_groups,
    find_authorized_similar_image_groups,
    get_authorized_image_details,
    get_authorized_library_stats,
    get_cached_translations_for_conversation,
    get_conversation_by_share_token,
    get_current_user,
    get_guest_session_id,
    is_ai_configured,
    list_authorized_generated_images_page,
    list_authorized_image_conversations,
    list_organized_conversations,
    list_recent_conversations,
    list_user_collections,
    list_user_conversation_folders,
    list_user_tags,
    remove_tag_from_image,
    rename_image_collection,
    rename_image_tag,
    resolve_conversation_access,
    save_image_annotation,
    set_image_archive_status,
    set_image_collection_membership,
    toggle_image_favorite,
)


@main_bp.route("/")
def index():
    """Render the AI Circle homepage with conversations accessible to the viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    recent_chats = list_organized_conversations(user=user, guest_id=guest_id)
    conversation_folders = list_user_conversation_folders(user=user, guest_id=guest_id)
    return render_template(
        "main/index.html",
        current_user_profile=user.to_public_dict() if user else None,
        preferred_language=get_effective_language(user),
        auto_translate=get_effective_auto_translate(user),
        supported_languages=list(SUPPORTED_LANGUAGES),
        recent_chats=recent_chats,
        conversation_folders=conversation_folders,
        active_conversation=None,
        share_token=None,
        ai_configured=is_ai_configured(),
    )


@main_bp.route("/share/<share_token>")
def open_shared_conversation(share_token: str):
    """Open a Read-Only or Collaborative conversation from a share link."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    conversation = get_conversation_by_share_token(share_token)

    if conversation is None:
        return (
            render_template(
                "main/share_error.html",
                title="Share Link Unavailable",
                message="This share link is invalid or has been revoked by the conversation owner.",
                show_login=False,
                next_url=url_for("main.index"),
            ),
            404,
        )

    access = resolve_conversation_access(
        conversation,
        user=user,
        guest_id=guest_id,
        share_token=share_token,
        join_collaborator=True,
    )

    if not access["allowed"]:
        if access["reason"] == "auth_required":
            return redirect(url_for("auth.login", next=url_for("main.open_shared_conversation", share_token=share_token)))
        if access["reason"] == "revoked":
            return (
                render_template(
                    "main/share_error.html",
                    title="Access Revoked",
                    message="Your access to this collaborative conversation was revoked by the owner.",
                    show_login=False,
                    next_url=url_for("main.index"),
                ),
                403,
            )
        return (
            render_template(
                "main/share_error.html",
                title="Access Denied",
                message="You do not have permission to view this conversation.",
                show_login=user is None,
                next_url=url_for("main.open_shared_conversation", share_token=share_token),
            ),
            403,
        )

    recent_chats = list_organized_conversations(user=user, guest_id=guest_id)
    conversation_folders = list_user_conversation_folders(user=user, guest_id=guest_id)
    target_language = get_effective_language(user)
    auto_translate = get_effective_auto_translate(user)
    translations_map = (
        get_cached_translations_for_conversation(
            conversation,
            target_language=target_language,
            viewer_user=user,
            viewer_guest_id=guest_id,
        )
        if auto_translate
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


@main_bp.route("/library")
def library():
    """Render the Generated Images Library for the current authenticated user/session."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    recent_chats = list_organized_conversations(user=user, guest_id=guest_id)
    conversation_folders = list_user_conversation_folders(user=user, guest_id=guest_id)
    image_page = list_authorized_generated_images_page(
        user=user,
        guest_id=guest_id,
        limit=20,
        offset=0,
    )
    image_collections = list_user_collections(user=user, guest_id=guest_id)
    image_tags = list_user_tags(user=user, guest_id=guest_id)
    library_archived_count = count_viewer_archived_images(user=user, guest_id=guest_id)
    library_stats = get_authorized_library_stats(user=user, guest_id=guest_id)
    library_conversations = list_authorized_image_conversations(
        user=user,
        guest_id=guest_id,
    )
    return render_template(
        "main/library.html",
        current_user_profile=user.to_public_dict() if user else None,
        preferred_language=get_effective_language(user),
        auto_translate=get_effective_auto_translate(user),
        supported_languages=list(SUPPORTED_LANGUAGES),
        recent_chats=recent_chats,
        conversation_folders=conversation_folders,
        active_conversation=None,
        share_token=None,
        ai_configured=is_ai_configured(),
        active_nav="library",
        generated_images=image_page["images"],
        library_total_count=image_page["total_count"],
        library_has_more=image_page["has_more"],
        library_page_size=image_page["limit"],
        library_conversations=library_conversations,
        image_collections=image_collections,
        image_tags=image_tags,
        library_archived_count=library_archived_count,
        library_stats=library_stats,
    )


def _parse_int_arg(name: str, default: int) -> int:
    raw = (request.args.get(name) or "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _parse_library_filter_args():
    prompt_query = (request.args.get("q") or "").strip() or None
    conv_raw = (request.args.get("conversation_id") or "").strip()
    conv_id = int(conv_raw) if conv_raw.isdigit() else None
    collection_id = (request.args.get("collection_id") or "").strip() or None
    tag_id = (request.args.get("tag_id") or "").strip() or None
    month_filter = (request.args.get("month") or "").strip() or None
    sort_order = (request.args.get("sort") or "newest").strip().lower()
    if sort_order not in ("newest", "oldest"):
        sort_order = "newest"
    favorites_only = (request.args.get("favorites") or "").strip().lower() in ("1", "true", "yes")
    archived_raw = (request.args.get("archived") or "active").strip().lower()
    if archived_raw in ("1", "true", "yes", "archived"):
        archived_mode = "archived"
    elif archived_raw == "all":
        archived_mode = "all"
    else:
        archived_mode = "active"
    return {
        "prompt_query": prompt_query,
        "conversation_id": conv_id,
        "collection_id": collection_id,
        "tag_id": tag_id,
        "month_filter": month_filter,
        "sort_order": sort_order,
        "favorites_only": favorites_only,
        "archived_mode": archived_mode,
    }


@main_bp.route("/api/library/images", methods=["GET"])
def api_library_images():
    """Return paginated JSON list of generated images the current viewer is authorized to access."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    filters = _parse_library_filter_args()
    limit = max(1, min(_parse_int_arg("limit", 20), 100))
    offset = max(0, _parse_int_arg("offset", 0))

    page = list_authorized_generated_images_page(
        user=user,
        guest_id=guest_id,
        limit=limit,
        offset=offset,
        **filters,
    )
    collections = list_user_collections(user=user, guest_id=guest_id)
    tags = list_user_tags(user=user, guest_id=guest_id)
    conversations = list_authorized_image_conversations(user=user, guest_id=guest_id)
    archived_count = count_viewer_archived_images(user=user, guest_id=guest_id)
    stats = get_authorized_library_stats(user=user, guest_id=guest_id)
    return (
        jsonify(
            {
                "images": page["images"],
                "count": len(page["images"]),
                "total_count": page["total_count"],
                "displayed_count": page["displayed_count"],
                "limit": page["limit"],
                "offset": page["offset"],
                "has_more": page["has_more"],
                "collections": collections,
                "tags": tags,
                "conversations": conversations,
                "sort": filters["sort_order"],
                "favorites_only": filters["favorites_only"],
                "collection_id": filters["collection_id"],
                "tag_id": filters["tag_id"],
                "month": filters["month_filter"],
                "archived_only": filters["archived_mode"] == "archived",
                "archived_count": archived_count,
                "stats": stats,
            }
        ),
        200,
    )


@main_bp.route("/api/library/images/<token>/favorite", methods=["POST"])
def api_toggle_library_favorite(token: str):
    """Toggle or set the current viewer's favorite state on an authorized generated image."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    payload = request.get_json(silent=True) or {}
    desired = payload.get("favorite")
    if desired is not None and not isinstance(desired, bool):
        return jsonify({"error": "'favorite' must be a boolean when provided."}), 400

    result, err = toggle_image_favorite(
        token=token,
        user=user,
        guest_id=guest_id,
        favorite=desired,
    )
    if err == "not_found":
        return jsonify({"error": "Image not found."}), 404
    if err == "forbidden":
        return jsonify({"error": "You do not have permission to favorite this image."}), 403
    return jsonify(result), 200


@main_bp.route("/api/library/collections", methods=["GET"])
def api_list_collections():
    """List collections owned by the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    cols = list_user_collections(user=user, guest_id=guest_id)
    return jsonify({"collections": cols, "count": len(cols)}), 200


@main_bp.route("/api/library/collections", methods=["POST"])
def api_create_collection():
    """Create a custom image collection owned by the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    payload = request.get_json(silent=True) or {}
    col, err, status = create_image_collection(
        payload.get("name") or "",
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"collection": col}), status


@main_bp.route("/api/library/collections/<public_id>", methods=["PATCH"])
def api_rename_collection(public_id: str):
    """Rename a collection owned by the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    payload = request.get_json(silent=True) or {}
    col, err, status = rename_image_collection(
        public_id,
        payload.get("name") or "",
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"collection": col}), status


@main_bp.route("/api/library/collections/<public_id>", methods=["DELETE"])
def api_delete_collection(public_id: str):
    """Delete an owned collection without deleting its images."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    res, err, status = delete_image_collection(
        public_id,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(res), status


@main_bp.route("/api/library/collections/<public_id>/images/<token>", methods=["POST"])
def api_add_image_to_collection(public_id: str, token: str):
    """Add an authorized generated image to an owned collection."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    res, err, status = set_image_collection_membership(
        public_id,
        token,
        add=True,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(res), status


@main_bp.route("/api/library/collections/<public_id>/images/<token>", methods=["DELETE"])
def api_remove_image_from_collection(public_id: str, token: str):
    """Remove a generated image from an owned collection."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    res, err, status = set_image_collection_membership(
        public_id,
        token,
        add=False,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(res), status


@main_bp.route("/api/library/images/download-zip", methods=["POST"])
def api_download_library_zip():
    """Generate and stream an on-demand ZIP archive of selected authorized images."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    payload = request.get_json(silent=True) or {}
    tokens = payload.get("tokens")

    zip_bytes, err, status = build_authorized_images_zip(
        tokens,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status

    response = Response(zip_bytes, status=200, mimetype="application/zip")
    response.headers["Content-Disposition"] = 'attachment; filename="ai-circle-images.zip"'
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@main_bp.route("/api/library/images/<token>/details", methods=["GET"])
def api_library_image_details(token: str):
    """Return full safe metadata and image dimensions for an authorized Library image."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    details, err, status = get_authorized_image_details(
        token=token,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    response = jsonify({"details": details})
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response, 200


@main_bp.route("/api/library/images/<token>/annotation", methods=["PUT", "POST"])
def api_save_library_image_annotation(token: str):
    """Create, update, or clear the current viewer's private title and note for an image."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload."}), 400

    kwargs = {}
    if "title" in payload or "custom_title" in payload:
        kwargs["title"] = payload["title"] if "title" in payload else payload["custom_title"]
    if "note" in payload or "personal_note" in payload:
        kwargs["note"] = payload["note"] if "note" in payload else payload["personal_note"]

    if not kwargs:
        return jsonify({"error": "Provide 'title' or 'note' to update."}), 400

    result, err, status = save_image_annotation(
        token=token,
        user=user,
        guest_id=guest_id,
        **kwargs,
    )
    if err:
        return jsonify({"error": err}), status
    response = jsonify({"annotation": result})
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response, 200


@main_bp.route("/api/library/images/<token>/archive", methods=["POST"])
def api_toggle_library_archive(token: str):
    """Archive or restore an authorized generated image privately for the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    payload = request.get_json(silent=True) or {}
    desired = payload.get("archived")
    if desired is not None and not isinstance(desired, bool):
        return jsonify({"error": "'archived' must be a boolean when provided."}), 400

    result, err, status = set_image_archive_status(
        token=token,
        archived=desired,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(result), 200


@main_bp.route("/api/library/tags", methods=["GET"])
def api_list_library_tags():
    """List custom tags owned by the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    tags = list_user_tags(user=user, guest_id=guest_id)
    return jsonify({"tags": tags, "count": len(tags)}), 200


@main_bp.route("/api/library/images/<token>/tags", methods=["POST"])
def api_add_library_image_tag(token: str):
    """Attach a custom private tag to an authorized Library image."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=True)
    payload = request.get_json(silent=True) or {}
    result, err, status = add_tag_to_image(
        image_token=token,
        tag_name=payload.get("name") if isinstance(payload, dict) else "",
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(result), 200


@main_bp.route("/api/library/images/<token>/tags/<public_id>", methods=["DELETE"])
def api_remove_library_image_tag(token: str, public_id: str):
    """Remove a custom private tag from an authorized Library image."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    result, err, status = remove_tag_from_image(
        image_token=token,
        tag_public_id=public_id,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(result), 200


@main_bp.route("/api/library/tags/<public_id>", methods=["PATCH"])
def api_rename_library_tag(public_id: str):
    """Rename a viewer-owned custom tag."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    payload = request.get_json(silent=True) or {}
    tag, err, status = rename_image_tag(
        tag_public_id=public_id,
        new_name=payload.get("name") if isinstance(payload, dict) else "",
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify({"tag": tag}), 200


@main_bp.route("/api/library/tags/<public_id>", methods=["DELETE"])
def api_delete_library_tag(public_id: str):
    """Delete a viewer-owned custom tag without deleting images."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    res, err, status = delete_image_tag(
        tag_public_id=public_id,
        user=user,
        guest_id=guest_id,
    )
    if err:
        return jsonify({"error": err}), status
    return jsonify(res), 200


@main_bp.route("/api/library/export", methods=["GET"])
def api_export_library_metadata():
    """Stream on-demand JSON or CSV metadata export for authorized Library images."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    fmt = (request.args.get("format") or "json").strip().lower()
    scope = (request.args.get("scope") or "filtered").strip().lower()
    filters = _parse_library_filter_args()

    content, mimetype, err, status = export_authorized_library_metadata(
        export_format=fmt,
        scope=scope,
        user=user,
        guest_id=guest_id,
        **filters,
    )
    if err:
        return jsonify({"error": err}), status

    ext = "csv" if fmt == "csv" else "json"
    filename = f"ai-circle-library-export-{scope}.{ext}"
    response = Response(content, status=200, mimetype=mimetype)
    response.headers["Content-Disposition"] = f'attachment; filename="{filename}"'
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@main_bp.route("/api/library/stats", methods=["GET"])
def api_library_stats():
    """Return private Library Overview statistics for the current viewer."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    stats = get_authorized_library_stats(user=user, guest_id=guest_id)
    response = jsonify({"stats": stats})
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response, 200


@main_bp.route("/api/library/duplicates", methods=["GET"])
def api_library_duplicates():
    """Detect exact byte-identical image groups among viewer-authorized images."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    result = find_authorized_duplicate_image_groups(user=user, guest_id=guest_id)
    response = jsonify(result)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response, 200


@main_bp.route("/api/library/similar", methods=["GET"])
def api_library_similar():
    """Detect visually similar image groups using perceptual hashing across authorized images."""
    user = get_current_user()
    guest_id = None if user else get_guest_session_id(create=False)
    threshold = _parse_int_arg("threshold", 10)
    result = find_authorized_similar_image_groups(
        user=user,
        guest_id=guest_id,
        threshold=threshold,
    )
    response = jsonify(result)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response, 200
