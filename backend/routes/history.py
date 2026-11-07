from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from models import db, MealHistory, DetectedMeal, FoodItem
from services.health_analysis_service import HealthAnalysisService
from services.nutrition_service import NutritionService
from utils.auth_middleware import jwt_required
from utils.response_helpers import api_response, error_response

history_bp = Blueprint("history", __name__, url_prefix="/history")


@history_bp.route("", methods=["GET"])
@history_bp.route("/", methods=["GET"])
@jwt_required
def get_meal_history():
    """Retrieve historical meal logs, daily aggregated totals, and rolling averages."""

    days = int(request.args.get("days", 30))
    analysis = HealthAnalysisService.get_historical_analysis(request.user.id, days=days)

    return jsonify({
        "success": True,
        "userId": request.user.id,
        "history": analysis,
    }), 200


@history_bp.route("", methods=["POST"])
@history_bp.route("/", methods=["POST"])
@jwt_required
def log_manual_meal():
    """Manually log a meal with dish portions."""

    body = request.get_json() or {}
    meal_type = body.get("mealType", "LUNCH").upper()
    notes = body.get("notes", "Manually logged meal")
    items = body.get("items", [])
    ai_confidence = body.get("aiConfidence")

    if not items:
        return error_response("At least one food item is required to log a meal.", 400)

    try:
        # Calculate macros
        dish_inputs = [
            {
                "dishName": it.get("foodName") or it.get("dishName") or it.get("name", "Dish"),
                "weight": float(it.get("quantity") or it.get("weight") or 100),
            }
            for it in items
        ]
        tray_nutri = NutritionService.calculate_tray_nutrition(dish_inputs)

        meal = MealHistory(
            user_id=request.user.id,
            meal_type=meal_type,
            image_url=body.get("imageUrl"),
            notes=notes,
            total_calories=tray_nutri["calories"],
            total_protein=tray_nutri["protein"],
            total_carbs=tray_nutri["carbs"],
            total_fat=tray_nutri["fat"],
            total_fiber=tray_nutri["fiber"],
            ai_confidence=ai_confidence if isinstance(ai_confidence, (int, float)) else None,
            tray_type="DETECTED_TRAY",
        )
        db.session.add(meal)
        db.session.flush()

        for item_data in tray_nutri["items"]:
            f_item = FoodItem.query.filter(FoodItem.name.ilike(f"%{item_data['foodName']}%")).first()
            det_meal = DetectedMeal(
                meal_history_id=meal.id,
                food_item_id=f_item.id if f_item else None,
                generic_class=f_item.category if f_item else "Dish",
                food_name=item_data["foodName"],
                estimated_weight=item_data["weightGrams"],
                calories=item_data["calories"],
                protein=item_data["protein"],
                carbs=item_data["carbs"],
                fat=item_data["fat"],
                fiber=item_data["fiber"],
            )
            db.session.add(det_meal)

        db.session.commit()
        return api_response(
            data={"meal": meal.to_dict()},
            message="Meal logged successfully.",
            status_code=201,
        )
    except Exception as e:
        db.session.rollback()
        return error_response(f"Failed to log meal: {str(e)}", 500)


@history_bp.route("/<meal_id>", methods=["DELETE"])
@jwt_required
def delete_meal(meal_id: str):
    """Delete a logged meal record."""

    meal = MealHistory.query.filter_by(id=meal_id, user_id=request.user.id).first()
    if not meal:
        return error_response("Meal record not found.", 404)

    db.session.delete(meal)
    db.session.commit()
    return api_response(message="Meal record removed successfully.")
