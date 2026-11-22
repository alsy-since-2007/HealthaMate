import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

# Base backend directory
BASE_DIR = Path(__file__).resolve().parent

# Load .env file
load_dotenv(BASE_DIR / ".env")


def normalize_database_url(value):
    if not isinstance(value, str):
        return None
    database_url = value.strip()
    if database_url.lower() in ("", "null", "undefined"):
        return None
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql://", 1)
    try:
        make_url(database_url)
    except ArgumentError:
        return None
    return database_url


class Config:
    """Base Configuration for HealthMate Backend."""
    
    SECRET_KEY = os.getenv("SECRET_KEY", "healthmate_default_secret_key_2026")
    
    # Production deployments require PostgreSQL; development may use a local SQLite database.
    DATABASE_URL = normalize_database_url(os.getenv("DATABASE_URL"))
    SQLITE_FALLBACK_URI = f"sqlite:///{(BASE_DIR / 'healthmate.db').as_posix()}"
    SQLALCHEMY_DATABASE_URI = DATABASE_URL or SQLITE_FALLBACK_URI
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    AUTO_RECREATE_DB_DEV = os.getenv("AUTO_RECREATE_DB_DEV", "false").lower() in ("true", "1", "yes")
    
    # JWT Authentication Configuration
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "healthmate_jwt_secret_token_2026")
    JWT_EXPIRATION_HOURS = int(os.getenv("JWT_EXPIRATION_HOURS", 72))

    # CORS Configuration
    configured_origins = os.getenv("CORS_ORIGINS", "")
    CORS_ORIGINS = list(dict.fromkeys(
        [
            origin.strip()
            for origin in configured_origins.split(",")
            if origin.strip()
        ]
        + ["https://healthmate-alsy2.vercel.app"]
    ))
    # File Uploads
    UPLOAD_FOLDER = BASE_DIR / "uploads"
    LOG_FOLDER = BASE_DIR / "logs"
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16 MB max upload size
    ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
    
    # AI Engine Settings
    _best_pt_candidates = [
        BASE_DIR / "models" / "best.pt",
        BASE_DIR.parent / "ai" / "models" / "best.pt",
        BASE_DIR.parent / "runs" / "detect" / "train-2" / "weights" / "best.pt",
        BASE_DIR.parent / "best.pt",
        BASE_DIR.parent / "yolov8n.pt",
    ]
    _resolved_yolo = next((str(p.resolve()) for p in _best_pt_candidates if p.exists()), str(_best_pt_candidates[0]))
    _raw_yolo_env = os.getenv("YOLO_MODEL_PATH")
    if _raw_yolo_env:
        _p = Path(_raw_yolo_env)
        if _p.is_absolute() and _p.exists():
            YOLO_MODEL_PATH = str(_p.resolve())
        elif (BASE_DIR / _raw_yolo_env).exists():
            YOLO_MODEL_PATH = str((BASE_DIR / _raw_yolo_env).resolve())
        else:
            YOLO_MODEL_PATH = _resolved_yolo
    else:
        YOLO_MODEL_PATH = _resolved_yolo

    USE_MOCK_YOLO = os.getenv("USE_MOCK_YOLO", "false").lower() in ("true", "1", "yes")
    TRAY_CALIBRATION_MODEL = os.getenv("TRAY_CALIBRATION_MODEL", "IIM_SAMBALPUR_STANDARD_5_SLOT")
    TRAY_LENGTH_CM = float(os.getenv("TRAY_LENGTH_CM", "35"))
    TRAY_WIDTH_CM = float(os.getenv("TRAY_WIDTH_CM", "25"))
    TRAY_DEPTH_CM = float(os.getenv("TRAY_DEPTH_CM", "3.2"))
    TRAY_FALLBACK_FILL_RATIO = float(os.getenv("TRAY_FALLBACK_FILL_RATIO", "0.25"))
    DEPTH_ANYTHING_MODEL_ID = os.getenv(
        "DEPTH_ANYTHING_MODEL_ID",
        "depth-anything/Depth-Anything-V2-Metric-Indoor-Small-hf",
    )
    DEPTH_ANYTHING_LOCAL_FILES_ONLY = os.getenv(
        "DEPTH_ANYTHING_LOCAL_FILES_ONLY", "false"
    ).lower() in ("true", "1", "yes")
    
    # CSV Data Paths
    NUTRITION_CSV_PATH = BASE_DIR / "database" / "nutrition_data.csv"


class DevelopmentConfig(Config):
    DEBUG = True
    TESTING = False
    SQLALCHEMY_DATABASE_URI = Config.DATABASE_URL or Config.SQLITE_FALLBACK_URI


class ProductionConfig(Config):
    DEBUG = False
    TESTING = False


class TestingConfig(Config):
    DEBUG = True
    TESTING = True
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{BASE_DIR / 'test_healthmate.db'}"


config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
    "default": DevelopmentConfig,
}
