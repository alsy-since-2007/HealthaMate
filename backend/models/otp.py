import uuid
import json
from datetime import datetime, timezone, timedelta
from backend.models import db


class OtpRequest(db.Model):
    """Database model for One-Time Password (OTP) verification requests.
    
    Persists OTPs in SQLite to guarantee zero-loss session persistence
    across server reloads, worker processes, and client retries.
    """
    
    __tablename__ = "otp_requests"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = db.Column(db.String(120), nullable=False, index=True)
    code = db.Column(db.String(10), nullable=False)
    purpose = db.Column(db.String(30), default="SIGNUP")  # SIGNUP, LOGIN, RESET
    metadata_json = db.Column(db.Text, nullable=True)  # JSON-encoded signup payload (name, roll, diet)
    attempts = db.Column(db.Integer, default=0)
    expires_at = db.Column(db.DateTime, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    is_used = db.Column(db.Boolean, default=False)
    ip_address = db.Column(db.String(50), nullable=True)

    def is_expired(self) -> bool:
        """Check whether the OTP has elapsed past its expiration window."""
        now = datetime.now(timezone.utc)
        if self.expires_at.tzinfo is None:
            now_naive = datetime.now(timezone.utc).replace(tzinfo=None)
            return now_naive > self.expires_at
        return now > self.expires_at

    def get_metadata(self) -> dict:
        """Retrieve decoded JSON metadata if stored with the OTP request."""
        if not self.metadata_json:
            return {}
        try:
            return json.loads(self.metadata_json)
        except Exception:
            return {}

    def set_metadata(self, meta: dict) -> None:
        """Serialize metadata dictionary into JSON text."""
        self.metadata_json = json.dumps(meta) if meta else None

    def to_dict(self) -> dict:
        """Serialize OTP entity to dictionary."""
        return {
            "id": self.id,
            "email": self.email,
            "purpose": self.purpose,
            "attempts": self.attempts,
            "expiresAt": self.expires_at.isoformat() if self.expires_at else None,
            "isUsed": self.is_used,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<OtpRequest {self.email} ({self.purpose}) used={self.is_used}>"
