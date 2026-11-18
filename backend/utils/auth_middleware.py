import jwt
import uuid
from datetime import datetime, timezone, timedelta
from functools import wraps
from flask import request, jsonify, current_app

from models import AuthSession, db, User


def generate_jwt_token(user_id: str, email: str, role: str = 'STUDENT') -> str:
    expiration_hours = current_app.config.get('JWT_EXPIRATION_HOURS', 72)
    issued_at = datetime.now(timezone.utc)
    expires_at = issued_at + timedelta(hours=expiration_hours)
    session_id = str(uuid.uuid4())
    payload = {
        'sub': user_id,
        'email': email,
        'role': role,
        'jti': session_id,
        'iat': issued_at,
        'exp': expires_at,
        'iss': 'HealthMate-IIMSambalpur',
    }
    secret = current_app.config.get('JWT_SECRET_KEY', 'healthmate_jwt_secret_token_2026')
    db.session.add(AuthSession(id=session_id, user_id=user_id, expires_at=expires_at))
    return jwt.encode(payload, secret, algorithm='HS256')


def decode_jwt_token(token: str) -> dict:
    secret = current_app.config.get('JWT_SECRET_KEY', 'healthmate_jwt_secret_token_2026')
    try:
        return jwt.decode(token, secret, algorithms=['HS256'], issuer='HealthMate-IIMSambalpur')
    except jwt.ExpiredSignatureError as exc:
        raise ValueError('Authentication token has expired. Please log in again.') from exc
    except jwt.InvalidTokenError as exc:
        raise ValueError('Invalid authentication token.') from exc


def get_token_from_header() -> str | None:
    auth_header = request.headers.get('Authorization')
    if auth_header and auth_header.lower().startswith('bearer '):
        return auth_header.split(' ', 1)[1].strip()
    return request.cookies.get('healthmate_token')


def _get_active_user(payload: dict):
    user_id = payload.get('sub')
    session_id = payload.get('jti')
    if not user_id or not session_id:
        return None

    auth_session = db.session.get(AuthSession, session_id)
    if not auth_session or auth_session.user_id != user_id or auth_session.revoked_at:
        return None

    expires_at = auth_session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        return None

    user = db.session.get(User, user_id)
    return user if user and user.is_active else None


def jwt_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if request.method == "OPTIONS":
            return f(*args, **kwargs)
        token = get_token_from_header()
        if not token:
            return jsonify({'success': False, 'error': 'Authorization token required'}), 401

        try:
            payload = decode_jwt_token(token)
            user = _get_active_user(payload)
            if not user:
                return jsonify({'success': False, 'error': 'User account inactive or not found'}), 401
            request.user = user
            request.user_id = user.id
            request.auth_payload = payload
        except ValueError as exc:
            return jsonify({'success': False, 'error': str(exc)}), 401
        except Exception:
            return jsonify({'success': False, 'error': 'Authentication verification failed'}), 401

        return f(*args, **kwargs)
    return decorated_function


def optional_jwt(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = get_token_from_header()
        request.user = None
        request.user_id = None

        if token:
            try:
                payload = decode_jwt_token(token)
                user = _get_active_user(payload)
                if user:
                    request.user = user
                    request.user_id = user.id
                    request.auth_payload = payload
            except Exception:
                pass

        return f(*args, **kwargs)
    return decorated_function
