import os
import secrets
from datetime import datetime, timezone
from urllib.parse import urlencode, quote

import requests
from flask import Blueprint, current_app, redirect, request, session

from models import User, db
from utils.auth_middleware import generate_jwt_token, optional_jwt
from utils.response_helpers import api_response, error_response

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")


@auth_bp.route("/signup", methods=["POST"])
def signup():
    """Deprecated: Google Sign-In is the only supported authentication flow."""
    return error_response(
        "Google Sign-In is the only supported authentication flow. Email signup has been removed.",
        410,
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    """Deprecated: Google Sign-In is the only supported authentication flow."""
    return error_response(
        "Google Sign-In is the only supported authentication flow. Password login has been removed.",
        410,
    )


@auth_bp.route("/google/login", methods=["GET"])
def google_login():
    """Create a Google OAuth consent URL for institutional login."""
    client_id = current_app.config.get("GOOGLE_CLIENT_ID") or os.getenv("GOOGLE_CLIENT_ID")
    if not client_id:
        return error_response("Google OAuth is not configured for this deployment.", 500)

    redirect_uri = current_app.config.get("GOOGLE_REDIRECT_URI") or os.getenv("GOOGLE_REDIRECT_URI")
    if not redirect_uri:
        return error_response("Google OAuth redirect URI is not configured.", 500)

    state = secrets.token_urlsafe(24)
    session["google_oauth_state"] = state

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "online",
        "prompt": "select_account",
        "state": state,
    }
    google_auth_url = "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params)
    return redirect(google_auth_url)


@auth_bp.route("/google/callback", methods=["GET"])
def google_callback():
    """Exchange Google OAuth authorization code and complete institutional sign-in."""
    error = request.args.get("error")
    if error:
        frontend_url = current_app.config.get("FRONTEND_URL") or os.getenv("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
        return redirect(f"{frontend_url}/login?auth_error={quote('Google sign-in was cancelled or failed. Please try again.')}")

    state = request.args.get("state")
    stored_state = session.get("google_oauth_state")
    if not stored_state or state != stored_state:
        return error_response("Invalid Google authentication state.", 400)

    client_id = current_app.config.get("GOOGLE_CLIENT_ID") or os.getenv("GOOGLE_CLIENT_ID")
    client_secret = current_app.config.get("GOOGLE_CLIENT_SECRET") or os.getenv("GOOGLE_CLIENT_SECRET")
    redirect_uri = current_app.config.get("GOOGLE_REDIRECT_URI") or os.getenv("GOOGLE_REDIRECT_URI")
    code = request.args.get("code")
    if not code or not client_id or not client_secret or not redirect_uri:
        return error_response("Google OAuth configuration is incomplete.", 500)

    token_response = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "code": code,
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        },
        timeout=30,
    )
    token_payload = token_response.json() if token_response.content else {}
    access_token = token_payload.get("access_token")
    if not access_token:
        return error_response("Google authentication failed while exchanging the token.", 401)

    userinfo_response = requests.get(
        "https://openidconnect.googleapis.com/v1/userinfo",
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=30,
    )
    userinfo_payload = userinfo_response.json() if userinfo_response.content else {}
    email = (userinfo_payload.get("email") or "").strip().lower()
    name = (userinfo_payload.get("name") or email.split("@")[0].replace(".", " ").title()).strip()

    allowed_domain = current_app.config.get("ALLOWED_EMAIL_DOMAIN", "iimsambalpur.ac.in")
    if not email or not email.endswith(f"@{allowed_domain}"):
        frontend_url = current_app.config.get("FRONTEND_URL") or os.getenv("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
        message = "Access restricted. Please sign in with your official IIM Sambalpur email."
        return redirect(f"{frontend_url}/login?auth_error={quote(message)}")

    user = User.query.filter_by(email=email).first()
    if not user:
        user = User(email=email, name=name, role="STUDENT", is_active=True)
        user.set_password(secrets.token_urlsafe(24))
        db.session.add(user)
        db.session.flush()

    user.last_login_at = datetime.now(timezone.utc)
    if not user.name:
        user.name = name
    db.session.commit()

    token = generate_jwt_token(user.id, user.email, user.role)
    frontend_url = current_app.config.get("FRONTEND_URL") or os.getenv("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
    session.pop("google_oauth_state", None)
    return redirect(f"{frontend_url}/?auth=google&token={quote(token)}")


@auth_bp.route("/me", methods=["GET"])
@optional_jwt
def get_current_user():
    """Retrieve currently authenticated user session and profile."""
    if not request.user:
        return error_response("Not authenticated", 401)
    return api_response(data={"user": request.user.to_dict()})
