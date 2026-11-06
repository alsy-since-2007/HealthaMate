from flask import Blueprint, request, jsonify
from backend.services.planning_service import PlanningService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

planning_bp = Blueprint("planning", __name__, url_prefix="/planning")


@planning_bp.route("/today", methods=["GET"])
@optional_jwt
def get_today_plan():
    """Retrieve current daily plan factoring in any active life event and safety floors."""
    if not request.user:
        return error_response("Authentication required", 401)

    plan = PlanningService.generate_daily_plan(request.user.id)
    return jsonify({"success": True, "plan": plan}), 200


@planning_bp.route("/event", methods=["POST"])
@optional_jwt
def declare_planning_event():
    """Declare a life event (e.g. SKIP_BREAKFAST, FASTING_DAY, RELIGIOUS_DAY, PARTY_DAY, OUTSIDE_FOOD, GYM_DAY)."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    event_type = body.get("eventType")
    metadata = body.get("metadata", {})

    if not event_type:
        return error_response("eventType is required", 400)

    try:
        updated_plan = PlanningService.set_active_event(
            user_id=request.user.id,
            event_type=event_type,
            metadata=metadata,
        )
        return jsonify({
            "success": True,
            "message": f"Planning event '{event_type}' activated successfully.",
            "plan": updated_plan,
        }), 200
    except ValueError as ve:
        return error_response(str(ve), 400)
    except Exception as e:
        return error_response(f"Planning error: {str(e)}", 500)


@planning_bp.route("/clear", methods=["POST"])
@optional_jwt
def clear_planning_event():
    """Clear active life event and revert to standard mess cyclic plan."""
    if not request.user:
        return error_response("Authentication required", 401)

    reverted_plan = PlanningService.clear_active_event(request.user.id)
    return jsonify({
        "success": True,
        "message": "Planning event cleared. Reverted to standard daily plan.",
        "plan": reverted_plan,
    }), 200
