"""Authentication routes for registration, login, logout, and current user status."""

from flask import jsonify, redirect, render_template, request, session, url_for

from app.blueprints.auth import auth_bp
from app.models.user import AVATAR_COLORS
from app.services import (
    authenticate_user,
    claim_guest_conversations,
    get_current_user,
    register_user,
)


def _safe_next_url(raw_next: str | None) -> str:
    """Allow only safe relative redirect targets within AI Circle."""
    target = (raw_next or "").strip()
    if target.startswith("/") and not target.startswith("//"):
        return target
    return url_for("main.index")


@auth_bp.route("/login", methods=["GET", "POST"])
def login():
    """Render login/register view or authenticate an existing user."""
    next_url = _safe_next_url(request.args.get("next") or request.form.get("next"))

    if request.method == "GET":
        if get_current_user() is not None:
            return redirect(next_url)
        return render_template(
            "auth/login.html",
            mode="login",
            next_url=next_url,
            avatar_colors=AVATAR_COLORS,
        )

    is_json = request.is_json
    payload = request.get_json(silent=True) or {} if is_json else request.form
    username = payload.get("username", "")
    password = payload.get("password", "")
    next_url = _safe_next_url(payload.get("next") or next_url)

    user = authenticate_user(username, password)
    if user is None:
        error_msg = "Invalid username or password."
        if is_json:
            return jsonify({"error": error_msg}), 401
        return (
            render_template(
                "auth/login.html",
                mode="login",
                error=error_msg,
                next_url=next_url,
                avatar_colors=AVATAR_COLORS,
            ),
            401,
        )

    session["user_id"] = user.id
    claim_guest_conversations(user)

    if is_json:
        return jsonify({"user": user.to_public_dict(), "next": next_url}), 200
    return redirect(next_url)


@auth_bp.route("/register", methods=["GET", "POST"])
def register():
    """Render registration view or create a new user account."""
    next_url = _safe_next_url(request.args.get("next") or request.form.get("next"))

    if request.method == "GET":
        if get_current_user() is not None:
            return redirect(next_url)
        return render_template(
            "auth/login.html",
            mode="register",
            next_url=next_url,
            avatar_colors=AVATAR_COLORS,
        )

    is_json = request.is_json
    payload = request.get_json(silent=True) or {} if is_json else request.form
    username = payload.get("username", "")
    password = payload.get("password", "")
    nickname = payload.get("nickname", "")
    avatar_color = payload.get("avatar_color", "purple")
    preferred_language = payload.get("preferred_language")
    next_url = _safe_next_url(payload.get("next") or next_url)

    user, error_msg = register_user(
        username=username,
        password=password,
        nickname=nickname,
        avatar_color=avatar_color,
        preferred_language=preferred_language,
    )
    if error_msg or user is None:
        if is_json:
            return jsonify({"error": error_msg or "Registration failed."}), 400
        return (
            render_template(
                "auth/login.html",
                mode="register",
                error=error_msg,
                next_url=next_url,
                avatar_colors=AVATAR_COLORS,
            ),
            400,
        )

    session["user_id"] = user.id
    claim_guest_conversations(user)

    if is_json:
        return jsonify({"user": user.to_public_dict(), "next": next_url}), 201
    return redirect(next_url)


@auth_bp.route("/logout", methods=["GET", "POST"])
def logout():
    """Clear the authenticated user from the session."""
    session.pop("user_id", None)
    if request.is_json:
        return jsonify({"ok": True}), 200
    return redirect(url_for("main.index"))


@auth_bp.route("/me", methods=["GET"])
def me():
    """Return the currently logged-in user's public profile, or null."""
    user = get_current_user()
    return jsonify({"user": user.to_public_dict() if user else None}), 200
