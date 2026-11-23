from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from models import db, User, Profile, HydrationLog, SleepLog, WeightLog, MealHistory, HealthScoreLog
from services.health_score_engine import HealthScoreEngine
from services.user_profile_service import UserProfileService
from utils.auth_middleware import optional_jwt
from utils.response_helpers import api_response, error_response

analytics_bp = Blueprint("analytics", __name__, url_prefix="/analytics")


@analytics_bp.route("/health-score", methods=["GET"])
@optional_jwt
def get_health_score():
    """Retrieve HealthMate Health Score (0-100), subscores, and improvement suggestions."""
    if not request.user:
        return error_response("Authentication required", 401)

    profile = UserProfileService.get_or_create_profile(request.user.id)
    if not profile.onboarding_complete:
        return error_response("Complete onboarding before viewing a health score", 409)
    date_str = request.args.get("date", datetime.now().strftime("%Y-%m-%d"))

    score_data = HealthScoreEngine.evaluate_daily_health_score(
        user_id=request.user.id,
        profile=profile,
        date_str=date_str,
        persist=True,
    )
    if score_data is None:
        if profile.health_score is None:
            return error_response(
                "Completed profile health metrics are unavailable.",
                409,
            )
        return jsonify({
            "success": True,
            "healthScore": {
                "date": date_str,
                "overallScore": profile.health_score,
                "subscores": None,
                "explanation": "Profile-based score; no meal or hydration data is available for this date yet.",
                "improvementSuggestions": [],
                "scoreType": "profile",
            },
        }), 200
    return jsonify({"success": True, "healthScore": score_data}), 200


@analytics_bp.route("/meal-score", methods=["POST"])
@optional_jwt
def evaluate_meal_score_endpoint():
    """Score a specific meal (0-100) with badge reasons (Good Protein, Low Fiber, High Carbs)."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    meal_macros = body.get("macros", {})
    meal_type = body.get("mealType", "LUNCH").upper()
    categories = body.get("categories", [])

    profile = UserProfileService.get_or_create_profile(request.user.id)
    if not profile.onboarding_complete:
        return error_response("Complete onboarding before scoring a meal", 409)
    eval_result = HealthScoreEngine.evaluate_meal_score(
        meal_macros=meal_macros,
        profile=profile,
        meal_type=meal_type,
        dish_categories=categories,
    )
    return jsonify({"success": True, "mealScore": eval_result}), 200


@analytics_bp.route("/hydration", methods=["GET"])
@optional_jwt
def get_hydration():
    """Retrieve today's hydration log and progress."""
    if not request.user:
        return error_response("Authentication required", 401)

    date_str = request.args.get("date", datetime.now().strftime("%Y-%m-%d"))
    log = HydrationLog.query.filter_by(user_id=request.user.id, date=date_str).first()
    profile = UserProfileService.get_or_create_profile(request.user.id)
    target = profile.water_intake_target

    return jsonify({
        "success": True,
        "date": date_str,
        "consumedMl": log.amount_ml if log else None,
        "targetMl": target,
        "score": log.score if log else None,
        "hydrationPercentage": round(log.amount_ml / target * 100) if log and target else None,
    }), 200


@analytics_bp.route("/hydration", methods=["POST"])
@optional_jwt
def log_hydration():
    """Log water intake in ml."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    amount_ml = float(body.get("amountMl", 250))
    date_str = body.get("date", datetime.now().strftime("%Y-%m-%d"))

    profile = UserProfileService.get_or_create_profile(request.user.id)
    target = profile.water_intake_target

    log = HydrationLog.query.filter_by(user_id=request.user.id, date=date_str).first()
    if not log:
        log = HydrationLog(user_id=request.user.id, date=date_str, amount_ml=amount_ml, target_ml=target)
        db.session.add(log)
    else:
        log.amount_ml += amount_ml
        log.target_ml = target

    log.score = min(100, int((log.amount_ml / target) * 100)) if target else None
    db.session.commit()

    return jsonify({
        "success": True,
        "message": f"Logged {amount_ml}ml water.",
        "hydration": log.to_dict(),
    }), 200


@analytics_bp.route("/sleep", methods=["GET"])
@optional_jwt
def get_sleep():
    """Retrieve sleep record and recovery impact."""
    if not request.user:
        return error_response("Authentication required", 401)

    date_str = request.args.get("date", datetime.now().strftime("%Y-%m-%d"))
    log = SleepLog.query.filter_by(user_id=request.user.id, date=date_str).first()

    return jsonify({
        "success": True,
        "sleep": log.to_dict() if log else None,
    }), 200


@analytics_bp.route("/sleep", methods=["POST"])
@optional_jwt
def log_sleep():
    """Log sleep duration and quality."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    if "durationHours" not in body or "quality" not in body:
        return error_response("durationHours and quality are required", 400)
    duration = float(body["durationHours"])
    quality = body["quality"].upper()
    if duration <= 0 or quality not in {"POOR", "FAIR", "GOOD", "EXCELLENT"}:
        return error_response("Provide a valid sleep duration and quality", 400)
    notes = body.get("notes")
    date_str = body.get("date", datetime.now().strftime("%Y-%m-%d"))

    recovery_score = 90 if duration >= 7.5 and quality == "GOOD" else (75 if duration >= 6.0 else 55)

    log = SleepLog.query.filter_by(user_id=request.user.id, date=date_str).first()
    if not log:
        log = SleepLog(
            user_id=request.user.id,
            date=date_str,
            duration_hours=duration,
            quality=quality,
            recovery_score=recovery_score,
            notes=notes,
        )
        db.session.add(log)
    else:
        log.duration_hours = duration
        log.quality = quality
        log.recovery_score = recovery_score
        log.notes = notes

    db.session.commit()
    return jsonify({"success": True, "sleep": log.to_dict()}), 200


@analytics_bp.route("/photo-timeline", methods=["GET"])
@optional_jwt
def get_photo_timeline():
    """Retrieve visual meal history timeline with dates, photos, foods, and nutrition."""
    if not request.user:
        return error_response("Authentication required", 401)

    meals = (
        MealHistory.query.filter_by(user_id=request.user.id)
        .order_by(MealHistory.created_at.desc())
        .limit(20)
        .all()
    )

    timeline = []
    for m in meals:
        timeline.append({
            "id": m.id,
            "date": m.created_at.strftime("%Y-%m-%d %H:%M") if m.created_at else None,
            "mealType": m.meal_type,
            "imageUrl": m.image_url,
            "mealScore": m.meal_score,
            "totalCalories": round(m.total_calories),
            "totalProtein": round(m.total_protein, 1),
            "totalCarbs": round(m.total_carbs, 1),
            "totalFat": round(m.total_fat, 1),
            "foods": [
                {
                    "foodName": f.food_name,
                    "estimatedWeight": f.estimated_weight,
                    "confidence": f.confidence,
                }
                for f in m.foods
            ],
        })

    return jsonify({"success": True, "timeline": timeline}), 200


@analytics_bp.route("/weight", methods=["GET"])
@optional_jwt
def get_weight_history():
    """Retrieve weight history trend."""
    if not request.user:
        return error_response("Authentication required", 401)

    logs = (
        WeightLog.query.filter_by(user_id=request.user.id)
        .order_by(WeightLog.logged_at.desc())
        .limit(30)
        .all()
    )
    profile = UserProfileService.get_or_create_profile(request.user.id)

    return jsonify({
        "success": True,
        "currentWeight": profile.weight,
        "history": [l.to_dict() for l in logs],
    }), 200


@analytics_bp.route("/weight", methods=["POST"])
@optional_jwt
def log_weight():
    """Record student bodyweight check-in."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    if "weightKg" not in body:
        return error_response("weightKg is required", 400)
    weight_kg = float(body["weightKg"])

    profile = UserProfileService.get_or_create_profile(request.user.id)
    if not profile.onboarding_complete:
        return error_response("Complete onboarding before updating weight", 409)
    profile.weight = weight_kg

    from services.health_analysis_service import HealthAnalysisService
    metrics = HealthAnalysisService.compute_biometrics_and_targets(
        age=profile.age,
        gender=profile.gender,
        height=profile.height,
        weight=weight_kg,
        activity_level=profile.activity_level,
        goal_type=profile.goal_type,
    )
    profile.bmi = metrics["bmi"]
    profile.bmi_category = metrics["bmiCategory"]
    profile.target_calories = metrics["targetCalories"]
    profile.target_protein = metrics["targetProtein"]

    w_log = WeightLog(user_id=request.user.id, weight_kg=weight_kg, bmi=metrics["bmi"])
    db.session.add(w_log)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Weight recorded and target calories recalibrated.",
        "profile": profile.to_dict(),
    }), 200
