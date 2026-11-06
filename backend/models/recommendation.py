import uuid
from datetime import datetime, timezone
from backend.models import db


class Recommendation(db.Model):
    """Personalized Nutrition and Health Recommendation Model."""
    
    __tablename__ = "recommendations"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    category = db.Column(
        db.String(50),
        nullable=False,
        default="MENU_TIP",
    )  # CALORIE_ALERT, PROTEIN_DEFICIT, MEDICAL_CAUTION, MENU_TIP, HYDRATION, MILESTONE
    priority = db.Column(db.String(20), default="NORMAL")  # HIGH, NORMAL, LOW
    is_read = db.Column(db.Boolean, default=False)
    action_text = db.Column(db.String(100), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    # Relationships
    user = db.relationship("User", back_populates="recommendations")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "userId": self.user_id,
            "title": self.title,
            "message": self.message,
            "category": self.category,
            "priority": self.priority,
            "isRead": self.is_read,
            "actionText": self.action_text,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }
        
    def __repr__(self) -> str:
        return f"<Recommendation [{self.priority}] {self.title}>"
