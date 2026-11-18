from flask import Flask
from routes.auth import auth_bp
from routes.detect import detect_bp
from routes.nutrition import nutrition_bp
from routes.menu import menu_bp
from routes.admin import admin_bp
from routes.profile import profile_bp
from routes.history import history_bp
from routes.recommendations import recommendations_bp
from routes.health import health_bp
from routes.analytics import analytics_bp
from routes.waste import waste_bp
from routes.gamification import gamification_bp
from routes.future_menu import future_menu_bp
from routes.favorites import favorites_bp
from routes.coach import coach_bp


def register_routes(app: Flask) -> None:
    """Register all modular route blueprints with Flask application."""
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(detect_bp)
    app.register_blueprint(nutrition_bp)
    app.register_blueprint(menu_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(history_bp)
    app.register_blueprint(recommendations_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(waste_bp)
    app.register_blueprint(gamification_bp)
    app.register_blueprint(future_menu_bp)
    app.register_blueprint(favorites_bp)
    app.register_blueprint(coach_bp)

    # Register with /api alias prefix so /api/auth/*, /api/detect/* etc. work identically
    app.register_blueprint(auth_bp, name="auth_api", url_prefix="/api/auth")
    app.register_blueprint(detect_bp, name="detect_api", url_prefix="/api/detect")
    app.register_blueprint(nutrition_bp, name="nutrition_api", url_prefix="/api/nutrition")
    app.register_blueprint(menu_bp, name="menu_api", url_prefix="/api/menu")
    app.register_blueprint(admin_bp, name="admin_api", url_prefix="/api/admin")
    app.register_blueprint(profile_bp, name="profile_api", url_prefix="/api/profile")
    app.register_blueprint(history_bp, name="history_api", url_prefix="/api/history")
    app.register_blueprint(recommendations_bp, name="recommendations_api", url_prefix="/api/recommendations")
    app.register_blueprint(analytics_bp, name="analytics_api", url_prefix="/api/analytics")
    app.register_blueprint(waste_bp, name="waste_api", url_prefix="/api/waste")
    app.register_blueprint(gamification_bp, name="gamification_api", url_prefix="/api/gamification")
    app.register_blueprint(future_menu_bp, name="future_menu_api", url_prefix="/api/future_menu")
    app.register_blueprint(favorites_bp, name="favorites_api", url_prefix="/api/favorites")
    app.register_blueprint(coach_bp, name="coach_api", url_prefix="/api/coach")
    app.register_blueprint(health_bp, name="health_api", url_prefix="/api")
