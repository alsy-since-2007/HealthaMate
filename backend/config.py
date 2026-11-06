import os
from pathlib import Path
from dotenv import load_dotenv

# Base backend directory
BASE_DIR = Path(__file__).resolve().parent

# Load .env file
load_dotenv(BASE_DIR / ".env", override=True)


class Config:
    """Base Configuration for HealthMate Backend."""
    
    SECRET_KEY = os.getenv("SECRET_KEY", "healthmate_default_secret_key_2026")
    
    # Database Configuration (PostgreSQL ready, defaults to SQLite)
    raw_db_url = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'healthmate.db'}")
    if raw_db_url.startswith("postgres://"):
        raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)
    SQLALCHEMY_DATABASE_URI = raw_db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    AUTO_RECREATE_DB_DEV = os.getenv("AUTO_RECREATE_DB_DEV", "false").lower() in ("true", "1", "yes")
    
    # JWT Authentication Configuration
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "healthmate_jwt_secret_token_2026")
    JWT_EXPIRATION_HOURS = int(os.getenv("JWT_EXPIRATION_HOURS", 72))

    # OTP / Email Configuration
    RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
    OTP_FROM_EMAIL = os.getenv("OTP_FROM_EMAIL", "")
    OTP_EXPIRY_MINUTES = int(os.getenv("OTP_EXPIRY_MINUTES", 5))
    OTP_RESEND_COOLDOWN_SECONDS = int(os.getenv("OTP_RESEND_COOLDOWN_SECONDS", 60))
    
    # CORS Configuration
    configured_origins = os.getenv("CORS_ORIGINS", "")
    CORS_ORIGINS = [
        origin.strip()
        for origin in configured_origins.split(",")
        if origin.strip()
    ]
    FRONTEND_URL = os.getenv("NEXT_PUBLIC_APP_URL") or os.getenv("FRONTEND_URL") or "http://localhost:3000"
    
    # Institution Domain Constraint
    ALLOWED_EMAIL_DOMAIN = os.getenv("ALLOWED_EMAIL_DOMAIN", "iimsambalpur.ac.in")
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
    GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
    GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:5000/auth/google/callback")
    NEXT_PUBLIC_GOOGLE_CLIENT_ID = os.getenv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", GOOGLE_CLIENT_ID)
    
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
    
    # CSV Data Paths
    NUTRITION_CSV_PATH = BASE_DIR / "database" / "nutrition_data.csv"
    MENU_CSV_PATH = BASE_DIR / "database" / "menu_data.csv"


class DevelopmentConfig(Config):
    DEBUG = True
    TESTING = False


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
