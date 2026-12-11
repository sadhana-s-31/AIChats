"""Local entry point for running the AI Circle development server."""

import os

from app import create_app
from app.extensions import socketio
from config import ENV_FILE_PATH

app = create_app()

if __name__ == "__main__":
    host = os.environ.get("FLASK_RUN_HOST", "127.0.0.1")
    port = int(os.environ.get("FLASK_RUN_PORT", "5000"))
    debug_enabled = bool(app.config.get("DEBUG", True))
    run_kwargs = {
        "host": host,
        "port": port,
        "debug": debug_enabled,
        "allow_unsafe_werkzeug": True,
    }
    if debug_enabled and ENV_FILE_PATH.is_file():
        run_kwargs["reloader_options"] = {"extra_files": [str(ENV_FILE_PATH)]}
    socketio.run(app, **run_kwargs)
