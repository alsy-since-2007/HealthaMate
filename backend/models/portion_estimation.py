import uuid
from datetime import datetime, timezone

from models import db


class TrayCalibration(db.Model):
    __tablename__ = "tray_calibration"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tray_length_cm = db.Column(db.Float, nullable=False, default=35.0)
    tray_width_cm = db.Column(db.Float, nullable=False, default=25.0)
    tray_depth_cm = db.Column(db.Float, nullable=False, default=3.2)
    fallback_fill_ratio = db.Column(db.Float, nullable=False, default=0.25)
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class FoodDensity(db.Model):
    __tablename__ = "food_densities"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    food_key = db.Column(db.String(80), nullable=False, unique=True, index=True)
    label = db.Column(db.String(100), nullable=False)
    density_g_per_cm3 = db.Column(db.Float, nullable=False)
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class PortionScan(db.Model):
    __tablename__ = "portion_scans"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    meal_type = db.Column(db.String(20), nullable=False)
    day_of_week = db.Column(db.String(15), nullable=False)
    image_width = db.Column(db.Integer, nullable=True)
    image_height = db.Column(db.Integer, nullable=True)
    tray_length_cm = db.Column(db.Float, nullable=False)
    tray_width_cm = db.Column(db.Float, nullable=False)
    tray_depth_cm = db.Column(db.Float, nullable=False)
    tray_bounds = db.Column(db.Text, nullable=True)
    depth_model_id = db.Column(db.String(200), nullable=True)
    depth_map_unit = db.Column(db.String(20), nullable=True)
    depth_model_available = db.Column(db.Boolean, nullable=False, default=False)
    depth_confidence = db.Column(db.Float, nullable=True)
    depth_map_path = db.Column(db.String(500), nullable=True)
    fallback_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    items = db.relationship("PortionScanItem", back_populates="scan", cascade="all, delete-orphan")


class PortionScanItem(db.Model):
    __tablename__ = "portion_scan_items"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    scan_id = db.Column(db.String(36), db.ForeignKey("portion_scans.id", ondelete="CASCADE"), nullable=False, index=True)
    box_id = db.Column(db.String(100), nullable=True)
    detected_label = db.Column(db.String(200), nullable=True)
    food_name = db.Column(db.String(200), nullable=True)
    menu_item_id = db.Column(db.String(36), db.ForeignKey("menu_meal_items.id", ondelete="SET NULL"), nullable=True)
    density_g_per_cm3 = db.Column(db.Float, nullable=True)
    area_cm2 = db.Column(db.Float, nullable=True)
    estimated_volume_cm3 = db.Column(db.Float, nullable=True)
    estimated_weight_g = db.Column(db.Float, nullable=True)
    portion_confidence = db.Column(db.Float, nullable=True)
    depth_confidence = db.Column(db.Float, nullable=True)
    detector_confidence = db.Column(db.Float, nullable=True)
    calories = db.Column(db.Float, nullable=True)
    protein = db.Column(db.Float, nullable=True)
    carbs = db.Column(db.Float, nullable=True)
    fat = db.Column(db.Float, nullable=True)
    fiber = db.Column(db.Float, nullable=True)
    bounding_box = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    scan = db.relationship("PortionScan", back_populates="items")
