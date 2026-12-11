"""Connections blueprint placeholder for managing friends and team members."""

from flask import Blueprint

connections_bp = Blueprint("connections", __name__)

from app.blueprints.connections import routes  # noqa: E402, F401
