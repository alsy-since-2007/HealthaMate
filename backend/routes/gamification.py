from flask import Blueprint, request, jsonify
from backend.services.gamification_service import GamificationService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

gamification_bp = Blueprint("gamification", __name__, url_prefix="/gamification")


@gamification_bp.route("", methods=["GET"])
@gamification_bp.route("/", methods=["GET"])
@optional_jwt
def get_gamification():
    """Retrieve student streak numbers, unlocked badges, and weekly goals."""
    if not request.user:
        return error_response("Authentication required", 401)

    dash = GamificationService.get_gamification_dashboard(request.user.id)
    return jsonify({"success": True, "gamification": dash}), 200


@gamification_bp.route("/unlock", methods=["POST"])
@optional_jwt
def unlock_badge():
    """Unlock an achievement badge."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    badge_key = body.get("badgeKey")
    if not badge_key:
        return error_response("badgeKey is required", 400)

    badge = GamificationService.unlock_badge_if_eligible(request.user.id, badge_key)
    return jsonify({
        "success": True,
        "message": f"Badge '{badge_key}' unlocked!",
        "badge": badge.to_dict() if badge else None,
    }), 200
