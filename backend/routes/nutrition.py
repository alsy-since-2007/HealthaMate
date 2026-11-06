from flask import Blueprint, request, jsonify
from backend.models import FoodItem, NutritionData
from backend.services.nutrition_service import NutritionService
from backend.utils.response_helpers import api_response, error_response

nutrition_bp = Blueprint("nutrition", __name__, url_prefix="/nutrition")


@nutrition_bp.route("", methods=["POST"])
@nutrition_bp.route("/", methods=["POST"])
def calculate_nutrition():
    """Calculate exact nutritional breakdown (calories, protein, carbs, fat, fiber).
    
    Accepts single dish:
        {"food_name": "Jeera Rice", "quantity": 180}
    Or multi-dish tray list:
        {"items": [{"food_name": "Jeera Rice", "quantity": 180}, {"food_name": "Navratan Dal", "quantity": 130}]}
    """
    body = request.get_json() or {}

    # Multi-dish request
    if "items" in body or "dishes" in body:
        items = body.get("items") or body.get("dishes") or []
        dish_inputs = [
            {
                "dishName": it.get("food_name") or it.get("dishName") or it.get("name", "Dish"),
                "weight": float(it.get("quantity") or it.get("weight") or it.get("servingWeight") or 100),
            }
            for it in items
        ]
        result = NutritionService.calculate_tray_nutrition(dish_inputs)
        return jsonify(result), 200

    # Single dish request
    food_name = (
        body.get("food_name")
        or body.get("foodName")
        or body.get("dish")
        or body.get("dishName")
        or body.get("name")
    )
    quantity = float(body.get("quantity") or body.get("weight") or body.get("servingWeight") or 100)

    if not food_name:
        return error_response("food_name is required.", 400)

    nutri = NutritionService.calculate_dish_nutrition(food_name, quantity)
    
    # Exact requested JSON output
    response = {
        "food_name": nutri["foodName"],
        "quantity": nutri["weightGrams"],
        "calories": nutri["calories"],
        "protein": nutri["protein"],
        "carbs": nutri["carbs"],
        "fat": nutri["fat"],
        "fiber": nutri["fiber"],
        "category": nutri.get("category"),
    }
    return jsonify(response), 200


@nutrition_bp.route("/foods", methods=["GET"])
def list_food_items():
    """List all available foods in the IIM Sambalpur nutrition catalog."""
    query = request.args.get("q", "").strip().lower()
    category = request.args.get("category", "").strip()
    diet_type = request.args.get("dietType", "").strip()

    db_query = FoodItem.query
    if query:
        db_query = db_query.filter(FoodItem.name.ilike(f"%{query}%"))
    if category:
        db_query = db_query.filter_by(category=category)
    if diet_type:
        db_query = db_query.filter_by(diet_type=diet_type)

    foods = db_query.order_by(FoodItem.category, FoodItem.name).all()
    return api_response(
        data={"total": len(foods), "foods": [f.to_dict() for f in foods]},
        message="Food catalog retrieved successfully.",
    )


@nutrition_bp.route("/food/<identifier>", methods=["GET"])
def get_food_detail(identifier: str):
    """Retrieve detailed nutritional breakdown for a specific food item by ID or name."""
    food = db.session.get(FoodItem, identifier)
    if not food:
        food = FoodItem.query.filter(FoodItem.name.ilike(f"%{identifier}%")).first()

    if not food:
        return error_response(f"Food item '{identifier}' not found in catalog.", 404)

    return api_response(data={"food": food.to_dict()})
