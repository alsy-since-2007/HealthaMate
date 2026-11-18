import re
from datetime import datetime, timezone

from flask import Blueprint, current_app, request
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from models import AuthSession, Profile, User, db
from utils.auth_middleware import generate_jwt_token, jwt_required
from utils.response_helpers import api_response, error_response

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")
EMAIL_PATTERN = re.compile(r"^[A-Z0-9._%+-]+@iimsambalpur\.ac\.in$", re.IGNORECASE)


def _validated_email(value):
    if not isinstance(value, str):
        return None
    email = value.strip().lower()
    if len(email) > 120 or not EMAIL_PATTERN.fullmatch(email):
        return None
    return email


def _issue_session(user):
    token = generate_jwt_token(user.id, user.email, user.role)
    db.session.commit()
    return token


@auth_bp.route("/register", methods=["POST", "OPTIONS"])
def register():
    if request.method == "OPTIONS":
        return "", 200
    payload = request.get_json(silent=True) or {}
    email = _validated_email(payload.get("email"))
    name = payload.get("name")
    roll_number = payload.get("rollNumber", payload.get("roll_number"))
    password = payload.get("password")

    if not email:
        return error_response("Use your @iimsambalpur.ac.in institute email.", 400)
    if not isinstance(name, str) or not name.strip():
        return error_response("Name is required.", 400)
    if len(name.strip()) > 100:
        return error_response("Name must be 100 characters or fewer.", 400)
    if not isinstance(roll_number, str) or not roll_number.strip():
        return error_response("Roll number is required.", 400)
    if len(roll_number.strip()) > 50:
        return error_response("Roll number must be 50 characters or fewer.", 400)
    if not isinstance(password, str) or len(password) < 8:
        return error_response("Password must be at least 8 characters.", 400)
    if len(password.encode("utf-8")) > 72:
        return error_response("Password must be no more than 72 UTF-8 bytes.", 400)

    if User.query.filter(func.lower(User.email) == email).first():
        return error_response("An account with this email already exists.", 409)

    user = User(
        email=email,
        name=name.strip(),
        roll_number=roll_number.strip(),
        role="STUDENT",
        is_active=True,
        last_login_at=datetime.now(timezone.utc),
    )
    user.set_password(password)
    db.session.add(user)

    try:
        db.session.flush()
        db.session.add(Profile(user_id=user.id))
        token = _issue_session(user)
    except IntegrityError:
        db.session.rollback()
        return error_response("An account with this email already exists.", 409)

    return api_response(
        data={"token": token, "user": user.to_dict()},
        message="Account created successfully.",
        status_code=201,
    )


@auth_bp.route("/login", methods=["POST", "OPTIONS"])
def login():
    if request.method == "OPTIONS":
        return "", 200
    payload = request.get_json(silent=True) or {}
    email = _validated_email(payload.get("email"))
    password = payload.get("password")

    if not email:
        return error_response("Use your @iimsambalpur.ac.in institute email.", 400)
    if not isinstance(password, str) or not password:
        return error_response("Email and password are required.", 400)

    user = User.query.filter(func.lower(User.email) == email).first()
    if not user or not user.is_active or not user.check_password(password):
        return error_response("Invalid institute email or password.", 401)

    user.last_login_at = datetime.now(timezone.utc)
    try:
        token = _issue_session(user)
    except IntegrityError:
        db.session.rollback()
        current_app.logger.exception("Could not create an authentication session.")
        return error_response("Unable to create a session. Please try again.", 500)

    return api_response(
        data={"token": token, "user": user.to_dict()},
        message="Signed in successfully.",
    )


@auth_bp.route("/logout", methods=["POST", "OPTIONS"])
@jwt_required
def logout():
    if request.method == "OPTIONS":
        return "", 200
    session_id = request.auth_payload.get("jti")
    auth_session = db.session.get(AuthSession, session_id)
    if auth_session and not auth_session.revoked_at:
        auth_session.revoked_at = datetime.now(timezone.utc)
        db.session.commit()
    return api_response(message="Signed out successfully.")


@auth_bp.route("/me", methods=["GET", "OPTIONS"])
@jwt_required
def get_current_user():
    if request.method == "OPTIONS":
        return "", 200
    return api_response(data={"user": request.user.to_dict()})
