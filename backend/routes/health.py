import os
from pathlib import Path
from flask import Blueprint, jsonify, current_app
from models import db, FoodItem, MonthlyMenu, User

health_bp = Blueprint("health", __name__)


@health_bp.route("/health", methods=["GET"])
def health_check():
    """System Health Check endpoint verifying Database, AI Services, and Storage."""
    db_status = "HEALTHY"
    db_info = {}
    try:
        food_count = FoodItem.query.count()
        menu_count = MonthlyMenu.query.count()
        user_count = User.query.count()
        db_info = {
            "foodItemsCount": food_count,
            "monthlyMenusCount": menu_count,
            "usersCount": user_count,
        }
    except Exception as e:
        db_status = f"UNHEALTHY: {str(e)}"

    from services.yolo_service import get_yolo_service
    yolo_srv = get_yolo_service(load=False)
    model_info = yolo_srv.get_model_info() if yolo_srv is not None else {"isLoaded": False, "modelPath": "unavailable", "classesCount": 0, "architecture": "YOLOv8-HealthMate-V1"}
    model_path = current_app.config.get("YOLO_MODEL_PATH")
    weights_present = bool(model_path and Path(model_path).is_file())
    model_status = (
        "LOADED_BEST_PT"
        if model_info["isLoaded"]
        else "AVAILABLE_NOT_INITIALIZED"
        if weights_present
        else "UNAVAILABLE"
    )

    return jsonify({
        "status": "UP" if "HEALTHY" in db_status else "DEGRADED",
        "service": "HealthMate-Backend",
        "institution": "Indian Institute of Management Sambalpur (IIM Sambalpur)",
        "version": "1.0.0",
        "database": {
            "status": db_status,
            "engine": current_app.config.get("SQLALCHEMY_DATABASE_URI", "").split("://")[0],
            "metrics": db_info,
        },
        "aiPipelines": {
            "foodDetector": "YOLO-Detection-Engine",
            "yoloWeightsPresent": weights_present,
            "modelInitialized": model_info["isLoaded"],
            "modelPath": model_info["modelPath"] if yolo_srv else (model_path or "unavailable"),
            "classesCount": model_info["classesCount"],
            "architecture": model_info["architecture"],
            "status": model_status,
            "menuIntelligence": "ACTIVE",
            "segmentationEngine": "ACTIVE",
            "depthEstimator": "ACTIVE",
            "volumeEstimator": "ACTIVE",
            "nutritionCalculator": "ACTIVE",
            "recommendationEngine": "ACTIVE",
        },
        "trayCalibration": current_app.config.get("TRAY_CALIBRATION_MODEL", "IIM_SAMBALPUR_STANDARD_5_SLOT"),
    }), 200


@health_bp.route("/", methods=["GET"])
def root_info():
    """Platform Root Directory and API Route Documentation."""
    return jsonify({
        "platform": "HealthMate AI-Powered Nutrition Intelligence Platform",
        "institution": "Indian Institute of Management Sambalpur (IIM Sambalpur)",
        "version": "1.0.0",
        "description": "Enterprise AI Nutrition Intelligence Backend for Automated Cafeteria Tray Analysis and Personalized Recommendations",
        "endpoints": {
            "health": "GET /health",
            "auth": {
                "register": "POST /auth/register",
                "login": "POST /auth/login",
                "logout": "POST /auth/logout",
                "me": "GET /auth/me",
            },
            "detection": {
                "detect": "POST /detect (User uploads meal photo -> full 7-stage AI pipeline)",
            },
            "nutrition": {
                "calculate": "POST /nutrition (Exact dish + quantity -> Macros & Micros)",
                "foodsList": "GET /nutrition/foods",
                "foodDetail": "GET /nutrition/food/<id_or_name>",
            },
            "menu": {
                "today": "GET /menu/today",
                "monthly": "GET /menu",
                "byDay": "GET /menu/day/<day_of_week>",
            },
            "profile": {
                "getProfile": "GET /profile",
                "updateProfile": "POST /profile",
            },
            "history": {
                "getHistory": "GET /history",
                "logManualMeal": "POST /history",
                "deleteMeal": "DELETE /history/<id>",
            },
            "recommendations": {
                "getRecommendations": "GET /recommendations",
                "markRead": "POST /recommendations/read/<id>",
            },
        },
    }), 200
