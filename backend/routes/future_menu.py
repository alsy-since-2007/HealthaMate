from flask import Blueprint, request, jsonify
from backend.services.future_menu_service import FutureMenuService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

future_menu_bp = Blueprint("future_menu", __name__, url_prefix="/future-menu")


@future_menu_bp.route("", methods=["GET"])
@future_menu_bp.route("/", methods=["GET"])
@optional_jwt
def analyze_future_menu():
    """Flagship Future Menu Intelligence: Evaluates tomorrow's and upcoming mess menu
    with active student goals, calorie banking, and favorite food alignment.
    """
    if not request.user:
        return error_response("Authentication required", 401)

    target_day = request.args.get("day")
    analysis = FutureMenuService.analyze_future_menu_strategy(
        user_id=request.user.id,
        target_day=target_day,
    )
    return jsonify({
        "success": True,
        "futureMenuIntelligence": analysis,
    }), 200
