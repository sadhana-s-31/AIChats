"""Main blueprint for core pages such as the AI Circle homepage."""

from flask import Blueprint

main_bp = Blueprint("main", __name__)

from app.blueprints.main import routes  # noqa: E402, F401
