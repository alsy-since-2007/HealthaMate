from flask import Blueprint, request, jsonify
from backend.models import db, FoodWasteRecord
from backend.services.food_waste_service import FoodWasteService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

waste_bp = Blueprint("food_waste", __name__, url_prefix="/food-waste")


@waste_bp.route("", methods=["POST"])
@waste_bp.route("/", methods=["POST"])
@optional_jwt
def analyze_waste():
    """Compare Before-Meal and After-Meal tray state to compute food waste percentage and score."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    meal_history_id = body.get("mealHistoryId")
    before_url = body.get("beforeImageUrl")
    after_url = body.get("afterImageUrl")
    initial_grams = body.get("initialWeightGrams")
    remaining_grams = body.get("remainingWeightGrams")

    result = FoodWasteService.analyze_food_waste(
        user_id=request.user.id,
        meal_history_id=meal_history_id,
        before_image_url=before_url,
        after_image_url=after_url,
        initial_weight_grams=initial_grams,
        remaining_weight_grams=remaining_grams,
    )
    return jsonify({"success": True, "foodWasteAnalysis": result}), 200


@waste_bp.route("", methods=["GET"])
@waste_bp.route("/", methods=["GET"])
@optional_jwt
def get_waste_history():
    """Retrieve student's food waste track record."""
    if not request.user:
        return error_response("Authentication required", 401)

    records = (
        FoodWasteRecord.query.filter_by(user_id=request.user.id)
        .order_by(FoodWasteRecord.logged_at.desc())
        .limit(20)
        .all()
    )

    avg_score = (
        round(sum(r.waste_score for r in records) / len(records)) if records else 90
    )
    avg_waste = (
        round(sum(r.waste_percentage for r in records) / len(records), 1) if records else 8.5
    )

    return jsonify({
        "success": True,
        "averageWasteScore": avg_score,
        "averageWastePercentage": avg_waste,
        "records": [r.to_dict() for r in records],
    }), 200
