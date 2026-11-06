import jwt
from datetime import datetime, timezone, timedelta
from functools import wraps
from flask import request, jsonify, current_app

from backend.models import db, User


def generate_jwt_token(user_id: str, email: str, role: str = 'STUDENT') -> str:
    expiration_hours = current_app.config.get('JWT_EXPIRATION_HOURS', 72)
    payload = {
        'sub': user_id,
        'email': email,
        'role': role,
        'iat': datetime.now(timezone.utc),
        'exp': datetime.now(timezone.utc) + timedelta(hours=expiration_hours),
        'iss': 'HealthMate-IIMSambalpur',
    }
    secret = current_app.config.get('JWT_SECRET_KEY', 'healthmate_jwt_secret_token_2026')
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


def jwt_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = get_token_from_header()
        if not token:
            return jsonify({'success': False, 'error': 'Authorization token required'}), 401

        try:
            payload = decode_jwt_token(token)
            user_id = payload.get('sub')
            user = db.session.get(User, user_id)
            if not user or not user.is_active:
                return jsonify({'success': False, 'error': 'User account inactive or not found'}), 401
            request.user = user
            request.user_id = user_id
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
                user_id = payload.get('sub')
                user = db.session.get(User, user_id)
                if user and user.is_active:
                    request.user = user
                    request.user_id = user_id
            except Exception:
                pass

        return f(*args, **kwargs)
    return decorated_function
