from flask import Blueprint, request, jsonify
from backend.models import db, Recommendation, User
from backend.services.recommendation_service import RecommendationService
from backend.utils.auth_middleware import optional_jwt
from backend.utils.response_helpers import api_response, error_response

recommendations_bp = Blueprint("recommendations", __name__, url_prefix="/recommendations")


@recommendations_bp.route("", methods=["GET"])
@recommendations_bp.route("/", methods=["GET"])
@optional_jwt
def get_recommendations():
    """Retrieve personalized recommendations for the active user.
    Analyzes current intake, clinical conditions, allergies, goals, and upcoming menus.
    """
    if not request.user:
        return error_response("Authentication required", 401)

    # Generate fresh recommendations
    recs = RecommendationService.generate_recommendations(
        user_id=request.user.id,
        persist=True,
    )

    # Also load from database
    db_recs = (
        Recommendation.query.filter_by(user_id=request.user.id)
        .order_by(Recommendation.created_at.desc())
        .limit(10)
        .all()
    )

    return jsonify({
        "success": True,
        "userId": request.user.id,
        "recommendations": [r.to_dict() for r in db_recs] if db_recs else recs,
    }), 200


@recommendations_bp.route("/read/<rec_id>", methods=["POST"])
@optional_jwt
def mark_read(rec_id: str):
    """Mark a recommendation card as read."""
    if not request.user:
        return error_response("Authentication required", 401)

    rec = Recommendation.query.filter_by(id=rec_id, user_id=request.user.id).first()
    if not rec:
        return error_response("Recommendation not found.", 404)

    rec.is_read = True
    db.session.commit()
    return api_response(message="Recommendation marked as read.")
