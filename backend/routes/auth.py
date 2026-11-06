import json
import os
import secrets
from datetime import datetime, timezone, timedelta
from urllib.parse import urlencode, quote
import requests
from flask import Blueprint, request, jsonify, current_app, redirect, session
from backend.models import db, User, Profile, OtpRequest
from backend.utils.auth_middleware import generate_jwt_token, jwt_required, optional_jwt
from backend.utils.response_helpers import api_response, error_response
from backend.services.user_profile_service import UserProfileService

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")


@auth_bp.route("/signup", methods=["POST"])
def signup():
    """Register a new student or mess staff account."""
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    name = data.get("name", "").strip()
    role = data.get("role", "STUDENT").upper()

    if not email:
        return error_response("Official email address is required.", 400)

    # Domain restriction check
    allowed_domain = current_app.config.get("ALLOWED_EMAIL_DOMAIN", "iimsambalpur.ac.in")
    if allowed_domain and not email.endswith(f"@{allowed_domain}"):
        return error_response(
            f"Access restricted: Please enter an official @{allowed_domain} email address.",
            400,
        )

    # Check for existing user
    existing_user = User.query.filter_by(email=email).first()
    if existing_user:
        return error_response("An account with this institutional email already exists.", 409)

    try:
        user = User(
            email=email,
            name=name or email.split("@")[0].replace(".", " ").title(),
            role=role if role in ("STUDENT", "ADMIN", "MESS_MANAGER") else "STUDENT",
            is_active=True,
        )
        if password:
            user.set_password(password)
        else:
            user.set_password("IIMSambalpur@2026")

        db.session.add(user)
        db.session.flush()

        # Initialize profile with biometric data if provided in signup
        profile = UserProfileService.get_or_create_profile(user.id)
        if any(k in data for k in ["age", "gender", "height", "weight", "goalType", "dietPreference"]):
            UserProfileService.update_profile(user.id, data)

        db.session.commit()

        token = generate_jwt_token(user.id, user.email, user.role)
        return api_response(
            data={"token": token, "sessionToken": token, "user": user.to_dict()},
            message="User registered successfully.",
            status_code=201,
        )
    except Exception as e:
        db.session.rollback()
        return error_response(f"Signup error: {str(e)}", 500)


@auth_bp.route("/login", methods=["POST"])
def login():
    """Authenticate a registered user with email and password."""
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email:
        return error_response("Email address is required.", 400)

    if not password:
        return error_response("Password is required.", 400)

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return error_response("Invalid email or password.", 401)

    if not user.is_active:
        return error_response("This account is inactive. Please contact support.", 401)

    user.last_login_at = datetime.now(timezone.utc)
    db.session.commit()

    token = generate_jwt_token(user.id, user.email, user.role)
    return api_response(
        data={"token": token, "sessionToken": token, "user": user.to_dict()},
        message="Login successful.",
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
        user = User(
            email=email,
            name=name,
            role="STUDENT",
            is_active=True,
        )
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


@auth_bp.route("/send-otp", methods=["POST"])
def send_otp():
    """Generate, persist, and dispatch a 6-digit OTP for institutional verification."""
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    name = data.get("name", "").strip()
    roll_number = data.get("rollNumber", "").strip()
    diet = data.get("diet", "").strip()
    purpose = data.get("purpose", "").strip().upper()

    if not email:
        return error_response("Institutional email is required.", 400)

    allowed_domain = current_app.config.get("ALLOWED_EMAIL_DOMAIN", "iimsambalpur.ac.in")
    if allowed_domain and not email.endswith(f"@{allowed_domain}"):
        return error_response(f"Access restricted: Must be an official @{allowed_domain} address.", 400)

    if not purpose:
        purpose = "SIGNUP" if (name or roll_number) else "LOGIN"

    try:
        otp_expiry_minutes = int(current_app.config.get("OTP_EXPIRY_MINUTES", 5))
        resend_cooldown_seconds = int(current_app.config.get("OTP_RESEND_COOLDOWN_SECONDS", 60))

        recent_request = (
            OtpRequest.query.filter_by(email=email)
            .order_by(OtpRequest.created_at.desc())
            .first()
        )
        if recent_request and recent_request.created_at and datetime.now(timezone.utc) - recent_request.created_at < timedelta(seconds=resend_cooldown_seconds):
            return error_response(f"Please wait {resend_cooldown_seconds} seconds before requesting a new code.", 429)

        recent_window = (
            OtpRequest.query.filter_by(email=email)
            .filter(OtpRequest.created_at >= datetime.now(timezone.utc) - timedelta(minutes=30))
            .count()
        )
        if recent_window >= 5:
            return error_response("Too many OTP requests. Please try again later.", 429)

        generated_code = f"{secrets.randbelow(900000) + 100000}"
        OtpRequest.query.filter_by(email=email, is_used=False).delete()

        metadata_dict = {}
        if name:
            metadata_dict["name"] = name
        if roll_number:
            metadata_dict["rollNumber"] = roll_number
        if diet:
            metadata_dict["diet"] = diet

        client_ip = request.headers.get("X-Forwarded-For", request.remote_addr or "127.0.0.1")
        otp_entry = OtpRequest(
            email=email,
            code=generated_code,
            purpose=purpose,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=otp_expiry_minutes),
            attempts=0,
            is_used=False,
            ip_address=client_ip,
        )
        otp_entry.set_metadata(metadata_dict)

        db.session.add(otp_entry)
        db.session.commit()

        resend_api_key = current_app.config.get("RESEND_API_KEY", "").strip()
        from_email = current_app.config.get("OTP_FROM_EMAIL", "").strip() or "HealthMate <onboarding@resend.dev>"
        if resend_api_key:
            try:
                response = requests.post(
                    "https://api.resend.com/emails",
                    headers={
                        "Authorization": f"Bearer {resend_api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "from": from_email,
                        "to": [email],
                        "subject": "Your HealthMate verification code",
                        "html": (
                            f"<div style='font-family:Arial,sans-serif;background:#0b0f13;color:#e5e7eb;max-width:560px;margin:0 auto;padding:32px;border-radius:12px;'>"
                            f"<h2 style='color:#10b981;margin:0 0 12px;'>HealthMate</h2>"
                            f"<p style='margin:0 0 20px;color:#cbd5e1;'>Use the verification code below to sign in to HealthMate.</p>"
                            f"<div style='background:#111827;padding:20px;border-radius:10px;text-align:center;border:1px solid #065f46;'>"
                            f"<span style='font-size:32px;letter-spacing:8px;font-weight:700;color:#34d399;font-family:monospace;'>{generated_code}</span>"
                            f"</div>"
                            f"<p style='margin-top:20px;color:#9ca3af;font-size:12px;'>This code expires in {otp_expiry_minutes} minutes. Do not share it with anyone.</p>"
                            f"</div>"
                        ),
                    },
                    timeout=20,
                )
                response.raise_for_status()
            except Exception as email_err:
                db.session.rollback()
                current_app.logger.error(f"[Auth-OTP] Resend email failed for {email}: {email_err}")
                return error_response("Unable to connect to server. Please try again.", 500)

        current_app.logger.info(f"[Auth-OTP] Dispatched OTP code for {email} (purpose: {purpose})")
        return api_response(
            data={
                "email": email,
                "expiresInSeconds": otp_expiry_minutes * 60,
                "cooldownSeconds": resend_cooldown_seconds,
            },
            message=f"Verification code sent to {email}.",
            status_code=200,
        )
    except Exception as e:
        db.session.rollback()
        current_app.logger.error(f"[Auth-OTP] Error persisting OTP: {str(e)}")
        return error_response("Unable to connect to server. Please try again.", 500)


@auth_bp.route("/verify-otp", methods=["POST"])
def verify_otp():
    """Verify OTP against persistent SQLite database and complete account creation or login."""
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    
    # Support both 'code' and 'otp' parameter keys for client resilience
    code = (data.get("code") or data.get("otp") or "").strip()

    if not email:
        return error_response("Email address is required.", 400)
    if not code:
        return error_response("Verification code is required.", 400)

    try:
        # Fetch the latest active, non-used OTP for this email
        otp_entry = (
            OtpRequest.query.filter_by(email=email, is_used=False)
            .order_by(OtpRequest.created_at.desc())
            .first()
        )

        if not otp_entry:
            return error_response("Verification code expired. Please request a fresh code.", 400)

        if otp_entry.is_expired():
            otp_entry.is_used = True
            db.session.commit()
            return error_response("Verification code expired. Please request a fresh code.", 400)

        if otp_entry.attempts >= 5:
            otp_entry.is_used = True
            db.session.commit()
            return error_response("Too many failed attempts. Please request a fresh verification code.", 400)

        if otp_entry.code != code:                    otp_entry.attempts += 1
        db.session.commit()
        remaining = max(0, 5 - otp_entry.attempts)
        if remaining <= 0:
            otp_entry.is_used = True
            db.session.commit()
            return error_response("Verification code incorrect. Please request a fresh code.", 400)
        return error_response(f"Verification code incorrect. {remaining} attempt(s) remaining.", 400)
        # Match succeeded: mark OTP as consumed
        otp_entry.is_used = True

        # Retrieve stored signup metadata (name, roll, diet) if available
        meta = otp_entry.get_metadata()

        # Find or create user entity
        user = User.query.filter_by(email=email).first()
        is_new_user = False

        if not user:
            is_new_user = True
            user_name = meta.get("name") or email.split("@")[0].replace(".", " ").title()
            user = User(
                email=email,
                name=user_name,
                role="STUDENT",
                is_active=True,
            )
            user.set_password("IIMSambalpur@2026")
            db.session.add(user)
            db.session.flush()

            # Initialize profile with dietary preference if chosen in signup
            profile = UserProfileService.get_or_create_profile(user.id)
            if meta.get("diet"):
                UserProfileService.update_profile(user.id, {"dietPreference": meta.get("diet")})
        else:
            user.last_login_at = datetime.now(timezone.utc)
            if meta.get("name") and not user.name:
                user.name = meta.get("name")

        db.session.commit()

        # Generate JWT Bearer Token
        token = generate_jwt_token(user.id, user.email, user.role)

        has_completed_onboarding = bool(user.profile and user.profile.age)

        return api_response(
            data={
                "token": token,
                "sessionToken": token,
                "user": user.to_dict(),
                "isNewUser": is_new_user,
                "hasCompletedOnboarding": has_completed_onboarding,
            },
            message="Verification successful. Logged in successfully.",
            status_code=200,
        )
    except Exception as e:
        db.session.rollback()
        current_app.logger.error(f"[Auth-OTP] Verification exception: {str(e)}")
        return error_response(f"Verification error: {str(e)}", 500)


@auth_bp.route("/me", methods=["GET"])
@optional_jwt
def get_current_user():
    """Retrieve currently authenticated user session and profile."""
    if not request.user:
        return error_response("Not authenticated", 401)
    return api_response(data={"user": request.user.to_dict()})
