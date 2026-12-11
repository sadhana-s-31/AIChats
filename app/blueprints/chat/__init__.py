"""Chat blueprint for conversations, sharing, and real-time Socket.IO events."""

from flask import Blueprint

chat_bp = Blueprint("chat", __name__)

from app.blueprints.chat import routes  # noqa: E402, F401
from app.blueprints.chat import socket_events  # noqa: E402, F401
