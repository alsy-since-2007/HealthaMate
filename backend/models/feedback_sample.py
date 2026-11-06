import uuid
from datetime import datetime, timezone

from backend.models import db


class FeedbackSample(db.Model):
    """Human-in-the-loop training feedback for menu detections."""

    __tablename__ = "feedback_samples"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    image = db.Column(db.String(500), nullable=False)
    original_uploaded_image_path = db.Column(db.String(500), nullable=True)
    cropped_food_image_path = db.Column(db.String(500), nullable=True)
    raw_yolo_prediction = db.Column(db.String(200), nullable=False)
    menu_adjusted_prediction = db.Column(db.String(200), nullable=True)
    final_prediction = db.Column(db.String(200), nullable=True)
    confidence = db.Column(db.Float, default=0.0)
    confidence_score = db.Column(db.Float, default=0.0)
    quantity = db.Column(db.Integer, default=1)
    raw_yolo_class_id = db.Column(db.String(50), nullable=True)
    menu_matched_dish = db.Column(db.String(200), nullable=True)
    final_dish = db.Column(db.String(200), nullable=True)
    corrected_dish = db.Column(db.String(200), nullable=True)
    meal_type = db.Column(db.String(30), nullable=True)
    day = db.Column(db.String(30), nullable=True)
    month = db.Column(db.String(30), nullable=True)
    year = db.Column(db.String(10), nullable=True)
    menu_day = db.Column(db.String(30), nullable=True)
    menu_item = db.Column(db.String(200), nullable=True)
    bounding_box_coordinates = db.Column(db.Text, nullable=True)
    bounding_boxes = db.Column(db.Text, nullable=True)
    model_version = db.Column(db.String(50), nullable=True)
    user_id = db.Column(db.String(36), nullable=True)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    status = db.Column(db.String(20), default="confirmed", nullable=False)
    reason = db.Column(db.Text, nullable=True)
    corrected_prediction = db.Column(db.String(200), nullable=True)
    yolo_prediction = db.Column(db.String(200), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "image": self.image,
            "originalUploadedImagePath": self.original_uploaded_image_path,
            "croppedFoodImagePath": self.cropped_food_image_path,
            "rawYoloPrediction": self.raw_yolo_prediction or self.yolo_prediction,
            "menuAdjustedPrediction": self.menu_adjusted_prediction,
            "finalPrediction": self.final_prediction,
            "finalDish": self.final_dish or self.final_prediction,
            "correctedPrediction": self.corrected_prediction or self.corrected_dish,
            "correctedDish": self.corrected_dish,
            "confidence": self.confidence,
            "confidenceScore": self.confidence_score or self.confidence,
            "quantity": self.quantity,
            "rawYoloClassId": self.raw_yolo_class_id,
            "menuMatchedDish": self.menu_matched_dish,
            "mealType": self.meal_type,
            "day": self.day or self.menu_day,
            "month": self.month,
            "year": self.year,
            "menuDay": self.menu_day or self.day,
            "menuItem": self.menu_item,
            "boundingBoxCoordinates": self.bounding_box_coordinates,
            "boundingBoxes": self.bounding_boxes,
            "modelVersion": self.model_version,
            "userId": self.user_id,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "status": self.status,
            "reason": self.reason,
        }
