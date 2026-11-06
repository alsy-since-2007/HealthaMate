from flask import Flask
from backend.routes.auth import auth_bp
from backend.routes.detect import detect_bp
from backend.routes.nutrition import nutrition_bp
from backend.routes.menu import menu_bp
from backend.routes.admin import admin_bp
from backend.routes.profile import profile_bp
from backend.routes.history import history_bp
from backend.routes.recommendations import recommendations_bp
from backend.routes.health import health_bp
from backend.routes.analytics import analytics_bp
from backend.routes.waste import waste_bp
from backend.routes.gamification import gamification_bp
from backend.routes.future_menu import future_menu_bp
from backend.routes.favorites import favorites_bp
from backend.routes.coach import coach_bp
from backend.routes.planning import planning_bp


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
    app.register_blueprint(planning_bp)
