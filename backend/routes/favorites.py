from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from backend.models import db, FavoriteFood, Profile
from backend.services.user_profile_service import UserProfileService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

favorites_bp = Blueprint("favorites", __name__, url_prefix="/favorites")


@favorites_bp.route("", methods=["GET"])
@favorites_bp.route("/", methods=["GET"])
@optional_jwt
def get_favorites():
    """Retrieve student's favorite foods, disliked foods, and most frequently eaten items."""
    if not request.user:
        return error_response("Authentication required", 401)

    profile = UserProfileService.get_or_create_profile(request.user.id)
    items = FavoriteFood.query.filter_by(profile_id=profile.id).all()

    favorites = [f.to_dict() for f in items if not f.is_disliked]
    disliked = [f.to_dict() for f in items if f.is_disliked]
    frequently_eaten = sorted(
        [f.to_dict() for f in items if f.frequency_count > 1],
        key=lambda x: x["frequencyCount"],
        reverse=True,
    )

    return jsonify({
        "success": True,
        "favoriteFoods": favorites,
        "dislikedFoods": disliked,
        "mostFrequentlyEaten": frequently_eaten,
    }), 200


@favorites_bp.route("", methods=["POST"])
@favorites_bp.route("/", methods=["POST"])
@optional_jwt
def add_favorite():
    """Add a food to student's favorite or disliked list."""
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    food_name = body.get("foodName", "").strip()
    is_disliked = body.get("isDisliked", False)

    if not food_name:
        return error_response("foodName is required", 400)

    profile = UserProfileService.get_or_create_profile(request.user.id)
    existing = FavoriteFood.query.filter_by(
        profile_id=profile.id,
        food_name=food_name,
    ).first()

    if existing:
        existing.is_disliked = is_disliked
    else:
        existing = FavoriteFood(
            profile_id=profile.id,
            food_name=food_name,
            is_disliked=is_disliked,
            frequency_count=1,
        )
        db.session.add(existing)

    db.session.commit()
    return jsonify({
        "success": True,
        "message": f"Updated preference for '{food_name}'.",
        "item": existing.to_dict(),
    }), 200


@favorites_bp.route("/<item_id>", methods=["DELETE"])
@optional_jwt
def remove_favorite(item_id: str):
    """Remove a food item from preference tracking."""
    if not request.user:
        return error_response("Authentication required", 401)

    profile = UserProfileService.get_or_create_profile(request.user.id)
    item = FavoriteFood.query.filter_by(id=item_id, profile_id=profile.id).first()
    if not item:
        return error_response("Item not found", 404)

    db.session.delete(item)
    db.session.commit()
    return api_response(message="Food preference removed successfully.")
