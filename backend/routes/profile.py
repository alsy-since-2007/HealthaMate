from flask import Blueprint, request, jsonify
from backend.models import db, User, Profile
from backend.services.user_profile_service import UserProfileService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

profile_bp = Blueprint("profile", __name__, url_prefix="/profile")


@profile_bp.route("", methods=["GET"])
@profile_bp.route("/", methods=["GET"])
@optional_jwt
def get_profile():
    """Retrieve user biometric profile, health conditions, allergies, and daily macro targets."""
    if not request.user:
        return error_response("Authentication required", 401)

    profile = UserProfileService.get_or_create_profile(request.user.id)
    return jsonify({
        "success": True,
        "user": request.user.to_dict(include_profile=False),
        "profile": profile.to_dict(),
    }), 200


@profile_bp.route("", methods=["POST"])
@profile_bp.route("/", methods=["POST"])
@optional_jwt
def update_profile():
    """Update profile metrics (age, height, weight, goal, conditions, allergies) and recalculate targets."""
    if not request.user:
        return error_response("Authentication required", 401)

    data = request.get_json() or {}
    try:
        updated_profile = UserProfileService.update_profile(request.user.id, data)
        return jsonify({
            "success": True,
            "message": "Health profile updated successfully.",
            "profile": updated_profile.to_dict(),
        }), 200
    except ValueError as ve:
        db.session.rollback()
        return error_response(str(ve), 400)
    except Exception as e:
        db.session.rollback()
        return error_response(f"Profile update error: {str(e)}", 500)
