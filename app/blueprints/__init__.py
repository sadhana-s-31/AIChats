"""Blueprint registration for AI Circle."""

from flask import Flask

from app.blueprints.auth import auth_bp
from app.blueprints.chat import chat_bp
from app.blueprints.connections import connections_bp
from app.blueprints.main import main_bp
from app.blueprints.settings import settings_bp


def register_blueprints(app: Flask) -> None:
    """Register all application blueprints onto the Flask app."""
    app.register_blueprint(main_bp)
    app.register_blueprint(auth_bp, url_prefix="/auth")
    app.register_blueprint(chat_bp, url_prefix="/chat")
    app.register_blueprint(connections_bp, url_prefix="/connections")
    app.register_blueprint(settings_bp, url_prefix="/settings")
