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
from routes.planning import planning_bp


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
