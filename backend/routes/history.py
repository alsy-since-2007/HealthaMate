from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from models import (
    db,
    DetectedMeal,
    FoodItem,
    MealHistory,
    MenuDetectionCorrection,
    MenuMealItem,
    MonthlyMenu,
)
from services.health_analysis_service import HealthAnalysisService
from services.nutrition_service import NutritionService
from utils.auth_middleware import jwt_required
from utils.numeric import safe_float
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
        resolved_items = []
        dish_inputs = []
        for item in items:
            if not isinstance(item, dict):
                return error_response("Each food item must be an object.", 400)
            menu_item_id = item.get("menuItemId")
            menu_item = db.session.get(MenuMealItem, menu_item_id) if menu_item_id else None
            if menu_item_id and not menu_item:
                return error_response("A selected menu item could not be found.", 404)
            if menu_item:
                active_menu = MonthlyMenu.query.filter_by(is_active=True).first()
                menu_day = menu_item.menu_meal.menu_day if menu_item.menu_meal else None
                if (
                    not active_menu
                    or not menu_day
                    or menu_day.menu_id != active_menu.id
                    or menu_day.day_of_week != datetime.now().strftime("%A").upper()
                    or menu_item.menu_meal.meal_type != meal_type
                ):
                    return error_response("The selected item is not part of today's meal menu.", 400)
            food_name = (
                menu_item.food_item.name
                if menu_item and menu_item.food_item
                else item.get("foodName") or item.get("dishName") or item.get("name", "Dish")
            )
            weight_value = item.get("quantity", item.get("weight"))
            weight = safe_float(weight_value)
            if weight is None or weight <= 0:
                return error_response("Food portion weights must be greater than zero.", 400)
            piece_count = item.get("pieceCount")
            if piece_count is not None and (
                isinstance(piece_count, bool)
                or not isinstance(piece_count, int)
                or piece_count < 1
            ):
                return error_response("pieceCount must be a positive integer.", 400)
            resolved_items.append({
                "menuItem": menu_item,
                "genericClass": item.get("genericClass"),
                "userConfirmed": item.get("userConfirmed") is True,
                "confidence": item.get("confidence"),
                "pieceCount": piece_count,
            })
            dish_inputs.append({
                "dishName": food_name,
                "weight": weight,
                **({"nutritionSource": "menu_item"} if menu_item else {}),
            })

        # Calculate macros from the selected menu item whenever one was supplied.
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

        for index, item_data in enumerate(tray_nutri["items"]):
            resolved = resolved_items[index]
            f_item = FoodItem.query.filter(FoodItem.name.ilike(item_data["foodName"])).first()
            det_meal = DetectedMeal(
                meal_history_id=meal.id,
                food_item_id=resolved["menuItem"].food_item_id if resolved["menuItem"] else f_item.id if f_item else None,
                menu_item_id=resolved["menuItem"].id if resolved["menuItem"] else None,
                generic_class=resolved["genericClass"] or (f_item.category if f_item else "Dish"),
                food_name=item_data["foodName"],
                estimated_weight=item_data["weightGrams"],
                confidence=resolved["confidence"] if resolved["confidence"] is not None else 0.0,
                user_confirmed=resolved["userConfirmed"],
                is_count_based=resolved["pieceCount"] is not None,
                piece_count=resolved["pieceCount"],
                nutrition_source=item_data.get("nutritionSource"),
                calories=item_data["calories"],
                protein=item_data["protein"],
                carbs=item_data["carbs"],
                fat=item_data["fat"],
                fiber=item_data["fiber"],
            )
            db.session.add(det_meal)
            if resolved["userConfirmed"]:
                try:
                    confidence = float(resolved["confidence"]) if resolved["confidence"] is not None else None
                except (TypeError, ValueError):
                    confidence = None
                if confidence is not None:
                    confidence = min(1.0, max(0.0, confidence))
                db.session.add(MenuDetectionCorrection(
                    detected_label=str(
                        resolved["genericClass"] or item_data["foodName"]
                    ).strip().casefold(),
                    menu_item_id=resolved["menuItem"].id if resolved["menuItem"] else None,
                    user_id=request.user.id,
                    user_confirmed=True,
                    confidence=confidence,
                ))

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
