import uuid
from datetime import datetime, timezone

from models import db


class MenuDetectionCorrection(db.Model):
    """Confirmed detector-to-menu-item associations used to rank future choices."""

    __tablename__ = "menu_detection_corrections"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    detected_label = db.Column(db.String(100), nullable=False, index=True)
    menu_item_id = db.Column(
        db.String(36),
        db.ForeignKey("menu_meal_items.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_confirmed = db.Column(db.Boolean, nullable=False, default=False)
    confidence = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
