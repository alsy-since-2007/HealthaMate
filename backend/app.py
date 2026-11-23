import os
import sys
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

# Add root directory to python path for clean package imports
BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from config import config_by_name, normalize_database_url
from models import db
from routes import register_routes
from sqlalchemy.engine import make_url


def create_app(config_name: str = None) -> Flask:
    """Application Factory for HealthMate Nutrition Intelligence Backend."""
    if not config_name:
        config_name = os.getenv("FLASK_ENV", "development")

    app = Flask(__name__, instance_relative_config=True)
    app.config.from_object(config_by_name.get(config_name, config_by_name["default"]))
    if config_name == "testing":
        database_uri = app.config["SQLALCHEMY_DATABASE_URI"]
        database_source = "TestingConfig"
        database_fallback = False
    else:
        raw_database_url = os.getenv("DATABASE_URL")
        database_uri = normalize_database_url(raw_database_url)
        database_source = "DATABASE_URL"
        database_fallback = False
        if database_uri is None:
            database_uri = app.config.get("SQLITE_FALLBACK_URI")
            database_source = "SQLite fallback"
            database_fallback = True
            normalized_raw_url = (
                raw_database_url.strip().lower()
                if isinstance(raw_database_url, str)
                else ""
            )
            if normalized_raw_url not in ("", "null", "undefined"):
                app.logger.warning("Invalid DATABASE_URL; using SQLite fallback.")
            else:
                app.logger.warning("No DATABASE_URL configured; using SQLite fallback.")
            if config_name == "production":
                app.logger.warning(
                    "Production is using local SQLite; configure DATABASE_URL for persistent, shared storage."
                )
        app.config["SQLALCHEMY_DATABASE_URI"] = database_uri

    database_provider = make_url(database_uri).get_backend_name().upper()
    app.config["DATABASE_PROVIDER"] = database_provider
    app.config["DATABASE_URL_SOURCE"] = database_source
    app.config["DATABASE_FALLBACK"] = database_fallback
    app.logger.info(
        "Database: Provider=%s URL source=%s Fallback=%s",
        database_provider,
        database_source,
        database_fallback,
    )

    # 1. Initialize CORS completely for all routes and origins
    CORS(
        app,
        resources={r"/*": {"origins": "*"}},
        supports_credentials=True,
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allow_headers=["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
        expose_headers=["Content-Type", "Authorization"],
    )

    # Ensure preflight OPTIONS requests are handled cleanly with 200 OK and CORS headers
    @app.before_request
    def handle_options_preflight():
        if request.method == "OPTIONS":
            return "", 200

    # 2. Ensure directories exist
    upload_dir = Path(app.config.get("UPLOAD_FOLDER", BACKEND_DIR / "uploads"))
    log_dir = Path(app.config.get("LOG_FOLDER", BACKEND_DIR / "logs"))
    upload_dir.mkdir(parents=True, exist_ok=True)
    log_dir.mkdir(parents=True, exist_ok=True)

    # 3. Initialize Database
    db.init_app(app)

    # 4. Register Route Blueprints
    register_routes(app)
    from routes.detect import (
        DEPTH_TIMEOUT_SECONDS,
        REQUEST_TIMEOUT_SECONDS,
        YOLO_TIMEOUT_SECONDS,
    )
    app.logger.info(
        "[SCANNER CONFIG] YOLO_TIMEOUT_SECONDS=%s DEPTH_TIMEOUT_SECONDS=%s REQUEST_TIMEOUT_SECONDS=%s",
        YOLO_TIMEOUT_SECONDS,
        DEPTH_TIMEOUT_SECONDS,
        REQUEST_TIMEOUT_SECONDS,
    )

    # 5. Route for serving uploaded images
    @app.route("/uploads/<path:filename>")
    def serve_upload(filename):
        return send_from_directory(upload_dir, filename)

    # 6. Global Error Handlers
    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({"success": False, "error": "Bad request", "details": str(e)}), 400

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"success": False, "error": "Endpoint or resource not found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({"success": False, "error": "HTTP Method not allowed on this endpoint"}), 405

    @app.errorhandler(413)
    def request_entity_too_large(_e):
        return jsonify({"success": False, "error": "IMAGE_TOO_LARGE"}), 413

    @app.errorhandler(500)
    def internal_server_error(e):
        app.logger.error("Unhandled server error.", exc_info=(type(e), e, e.__traceback__))
        return jsonify({"success": False, "error": "Internal server error"}), 500

    # 7. Schema Consistency Validation & Migration
    with app.app_context():
        try:
            from database.schema_sync import sync_database_schema
            sync_database_schema(app)
            from database.seed_admin import ensure_admin_account
            admin_created = ensure_admin_account()
            if admin_created is None:
                app.logger.warning(
                    "Admin seeding skipped; HEALTHMATE_ADMIN_PASSWORD is not configured."
                )
            else:
                app.logger.info(
                    "Initial admin account created." if admin_created else "Admin account is ready."
                )
        except Exception as seed_err:
            app.logger.exception("Database initialization failed: %s", seed_err)
            if config_name == "production":
                raise

    return app


# Application Instance
app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    host = os.getenv("HOST", "0.0.0.0")
    debug = os.getenv("FLASK_DEBUG", "0").lower() in ("1", "true", "yes")
    print(f"\n=======================================================")
    print(f"  HealthMate AI Nutrition Intelligence Backend")
    print(f"  Serving IIM Sambalpur Campus Cafeteria & Mess Ecosystem")
    print(f"  Listening on: http://localhost:{port}")
    print(f"  CORS Enabled for configured frontend origins")
    print(f"=======================================================\n")
    use_reloader = debug and os.getenv("FLASK_ENV", "development").lower() != "production"
    app.run(host=host, port=port, debug=debug, use_reloader=use_reloader)
