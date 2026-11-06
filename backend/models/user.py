import uuid
from datetime import datetime, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from backend.models import db


class User(db.Model):
    """User Model representing Students, Mess Managers, and Administrators."""
    
    __tablename__ = "users"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    name = db.Column(db.String(100), nullable=True)
    password_hash = db.Column(db.String(255), nullable=True)
    role = db.Column(db.String(20), default="STUDENT")  # STUDENT, ADMIN, MESS_MANAGER
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    last_login_at = db.Column(db.DateTime, nullable=True)
    
    # Relationships
    profile = db.relationship("Profile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    meal_histories = db.relationship("MealHistory", back_populates="user", cascade="all, delete-orphan", lazy="dynamic")
    recommendations = db.relationship("Recommendation", back_populates="user", cascade="all, delete-orphan", lazy="dynamic")
    
    def set_password(self, password: str) -> None:
        """Hash and set user password."""
        if password:
            self.password_hash = generate_password_hash(password)
            
    def check_password(self, password: str) -> bool:
        """Check password hash validity."""
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)
        
    def to_dict(self, include_profile: bool = True) -> dict:
        """Serialize user object to dictionary."""
        data = {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "isActive": self.is_active,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "lastLoginAt": self.last_login_at.isoformat() if self.last_login_at else None,
        }
        if include_profile and self.profile:
            data["profile"] = self.profile.to_dict()
        return data
        
    def __repr__(self) -> str:
        return f"<User {self.email} ({self.role})>"
