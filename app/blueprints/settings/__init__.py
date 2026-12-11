"""Settings blueprint placeholder for nickname, AI bot name, and theme preferences."""

from flask import Blueprint

settings_bp = Blueprint("settings", __name__)

from app.blueprints.settings import routes  # noqa: E402, F401
