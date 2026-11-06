import os
import sys
from pathlib import Path
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

# Add root directory to python path for clean package imports
BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from config import config_by_name
from models import db
from routes import register_routes


def create_app(config_name: str = None) -> Flask:
    """Application Factory for HealthMate Nutrition Intelligence Backend."""
    if not config_name:
        config_name = os.getenv("FLASK_ENV", "development")

    app = Flask(__name__, instance_relative_config=True)
    app.config.from_object(config_by_name.get(config_name, config_by_name["default"]))

    # 1. Initialize CORS for the deployed frontend domain(s)
    cors_origins = app.config.get("CORS_ORIGINS", [])
    CORS(
        app,
        resources={
            r"/*": {
                "origins": cors_origins if cors_origins and cors_origins != ["*"] else "*",
                "methods": ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
                "supports_credentials": True,
            }
        },
    )

    # 2. Ensure directories exist
    upload_dir = Path(app.config.get("UPLOAD_FOLDER", BACKEND_DIR / "uploads"))
    log_dir = Path(app.config.get("LOG_FOLDER", BACKEND_DIR / "logs"))
    upload_dir.mkdir(parents=True, exist_ok=True)
    log_dir.mkdir(parents=True, exist_ok=True)

    # 3. Initialize Database
    db.init_app(app)

    # 4. Register Route Blueprints
    register_routes(app)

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

    @app.errorhandler(500)
    def internal_server_error(e):
        return jsonify({"success": False, "error": "Internal server error", "details": str(e)}), 500

    # 7. Schema Consistency Validation & Migration
    with app.app_context():
        try:
            from database.schema_sync import sync_database_schema
            sync_database_schema(app)
        except Exception as seed_err:
            print(f"[HealthMate] Database initialization notice: {seed_err}")

        # 8. Load YOLO Inference Service at Backend Startup (best.pt)
        try:
            from services.yolo_service import get_yolo_service
            yolo_service = get_yolo_service(model_path=app.config.get("YOLO_MODEL_PATH"))
            app.extensions["yolo_service"] = yolo_service
            if yolo_service is not None:
                info = yolo_service.get_model_info()
                if info["isLoaded"]:
                    print(f"[HealthMate] YOLO Inference Engine LOADED at startup: {info.get('classesCount')} classes from {info.get('modelPath')}")
                else:
                    print(f"[HealthMate] YOLO Inference Engine running with calibrated fallback ({info.get('modelPath')})")
            else:
                print("[HealthMate] YOLO Inference Engine unavailable; app startup continues in degraded mode.")
        except Exception as yolo_err:
            print(f"[HealthMate] YOLO Model Startup Notice: {yolo_err}")

    return app


# Application Instance
app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    host = os.getenv("HOST", "0.0.0.0")
    debug = os.getenv("FLASK_DEBUG", "1").lower() in ("1", "true", "yes")
    print(f"\n=======================================================")
    print(f"  HealthMate AI Nutrition Intelligence Backend")
    print(f"  Serving IIM Sambalpur Campus Cafeteria & Mess Ecosystem")
    print(f"  Listening on: http://localhost:{port}")
    print(f"  CORS Enabled for configured frontend origins")
    print(f"=======================================================\n")
    app.run(host=host, port=port, debug=debug)
