"""Application factory for the AI Circle Flask application."""

import importlib
import os
from pathlib import Path

from flask import Flask

from app.blueprints import register_blueprints
from app.extensions import db, socketio
from config import apply_runtime_env_config, config_by_name


def create_app(config_name: str | None = None) -> Flask:
    """Create and configure an instance of the AI Circle Flask application."""
    env_name = config_name or os.environ.get("FLASK_ENV", "default")
    config_class = config_by_name.get(env_name, config_by_name["default"])

    flask_app = Flask(__name__, instance_relative_config=True)
    flask_app.config.from_object(config_class)
    apply_runtime_env_config(flask_app)

    # Ensure the instance and private upload folders exist outside app/static/.
    Path(flask_app.instance_path).mkdir(parents=True, exist_ok=True)
    for dir_key in ("VOICE_UPLOAD_DIR", "CUSTOM_VOICE_UPLOAD_DIR", "IMAGE_UPLOAD_DIR"):
        upload_dir = flask_app.config.get(dir_key)
        if upload_dir:
            Path(upload_dir).mkdir(parents=True, exist_ok=True)

    # Initialize Flask extensions.
    db.init_app(flask_app)
    socketio.init_app(flask_app, async_mode="threading")

    # Ensure SQLAlchemy models and Phase 1 schema columns exist.
    models = importlib.import_module("app.models")

    with flask_app.app_context():
        models.ensure_phase1_schema()

    # Register modular blueprints.
    register_blueprints(flask_app)

    return flask_app
