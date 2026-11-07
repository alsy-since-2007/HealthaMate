from flask import Blueprint, request, jsonify
from models import db, AIChatMessage
from services.ai_coach_service import AICoachService
from utils.auth_middleware import optional_jwt
from utils.response_helpers import api_response, error_response

coach_bp = Blueprint("ai_coach", __name__, url_prefix="/ai-coach")


@coach_bp.route("", methods=["POST"])
@coach_bp.route("/", methods=["POST"])
@optional_jwt
def ask_coach():
    """Chat with HealthMate AI Nutrition Coach.
    Answers dietary inquiries ('Can I eat Jalebi?', 'Should I eat Paneer tomorrow?')
    using contextual awareness of the student's health goals, consumed macros, and upcoming menus.
    """
    if not request.user:
        return error_response("Authentication required", 401)

    body = request.get_json() or {}
    message = body.get("message", "").strip()

    if not message:
        return error_response("Question or message is required", 400)

    answer = AICoachService.ask_coach(request.user.id, message)
    if "error" in answer:
        return error_response(answer["error"], 409)
    return jsonify({"success": True, "answer": answer}), 200


@coach_bp.route("/history", methods=["GET"])
@optional_jwt
def get_chat_history():
    """Retrieve chat history with the AI Coach."""
    if not request.user:
        return error_response("Authentication required", 401)

    messages = (
        AIChatMessage.query.filter_by(user_id=request.user.id)
        .order_by(AIChatMessage.timestamp.asc())
        .limit(50)
        .all()
    )

    return jsonify({
        "success": True,
        "history": [m.to_dict() for m in messages],
    }), 200
