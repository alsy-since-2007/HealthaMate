import uuid
import json
from datetime import datetime, timezone
from models import db


class MealHistory(db.Model):
    """User Meal History and Upload Record Model."""
    
    __tablename__ = "meal_history"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    meal_type = db.Column(db.String(20), nullable=False, default="LUNCH")  # BREAKFAST, LUNCH, SNACKS, DINNER
    image_url = db.Column(db.String(255), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    
    # Aggregated Meal Macros
    total_calories = db.Column(db.Float, default=0.0)
    total_protein = db.Column(db.Float, default=0.0)
    total_carbs = db.Column(db.Float, default=0.0)
    total_fat = db.Column(db.Float, default=0.0)
    total_fiber = db.Column(db.Float, default=0.0)
    
    # AI Engine & Scoring Metadata
    ai_confidence = db.Column(db.Float, nullable=True)
    meal_score = db.Column(db.Integer, default=85)
    tray_type = db.Column(db.String(100), default="IIM_SAMBALPUR_STANDARD_5_SLOT")
    detection_raw = db.Column(db.Text, nullable=True)  # JSON serialized pipeline telemetry
    
    # Food Waste Tracking
    before_image_url = db.Column(db.String(255), nullable=True)
    after_image_url = db.Column(db.String(255), nullable=True)
    consumed_weight_grams = db.Column(db.Float, nullable=True)
    remaining_weight_grams = db.Column(db.Float, nullable=True)
    food_waste_percentage = db.Column(db.Float, nullable=True)
    food_waste_score = db.Column(db.Integer, nullable=True)
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    # Relationships
    user = db.relationship("User", back_populates="meal_histories")
    foods = db.relationship("DetectedMeal", back_populates="meal_history", cascade="all, delete-orphan")
    
    def to_dict(self) -> dict:
        raw = None
        if self.detection_raw:
            try:
                raw = json.loads(self.detection_raw)
            except Exception:
                raw = self.detection_raw
                
        return {
            "id": self.id,
            "userId": self.user_id,
            "mealType": self.meal_type,
            "imageUrl": self.image_url,
            "notes": self.notes,
            "totalCalories": round(self.total_calories) if self.total_calories is not None else None,
            "totalProtein": round(self.total_protein, 1) if self.total_protein is not None else None,
            "totalCarbs": round(self.total_carbs, 1) if self.total_carbs is not None else None,
            "totalFat": round(self.total_fat, 1) if self.total_fat is not None else None,
            "totalFiber": round(self.total_fiber, 1) if self.total_fiber is not None else None,
            "aiConfidence": round(self.ai_confidence, 2) if self.ai_confidence else None,
            "mealScore": self.meal_score,
            "trayType": self.tray_type,
            "foodWaste": {
                "beforePhoto": self.before_image_url or self.image_url,
                "afterPhoto": self.after_image_url,
                "consumedGrams": round(self.consumed_weight_grams, 1) if self.consumed_weight_grams else None,
                "remainingGrams": round(self.remaining_weight_grams, 1) if self.remaining_weight_grams else None,
                "wastePercentage": round(self.food_waste_percentage, 1) if self.food_waste_percentage is not None else None,
                "wasteScore": self.food_waste_score,
            } if self.food_waste_percentage is not None else None,
            "detectionRaw": raw,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "foods": [food.to_dict() for food in self.foods],
        }


class DetectedMeal(db.Model):
    """Individual Detected Food Item in a Logged Meal."""
    
    __tablename__ = "detected_meals"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    meal_history_id = db.Column(db.String(36), db.ForeignKey("meal_history.id", ondelete="CASCADE"), nullable=False)
    food_item_id = db.Column(db.String(36), db.ForeignKey("food_items.id", ondelete="SET NULL"), nullable=True)
    menu_item_id = db.Column(db.String(36), db.ForeignKey("menu_meal_items.id", ondelete="SET NULL"), nullable=True, index=True)
    
    generic_class = db.Column(db.String(50), nullable=True)  # e.g., "Rice", "Dal", "Paneer"
    food_name = db.Column(db.String(100), nullable=False)     # e.g., "Jeera Rice"
    estimated_weight = db.Column(db.Float, nullable=False)   # in grams
    confidence = db.Column(db.Float, nullable=True)
    user_confirmed = db.Column(db.Boolean, nullable=False, default=False)
    nutrition_source = db.Column(db.String(30), nullable=True)
    
    # Special Food Rules: Count-based estimation (Roti, Paratha, Kulcha)
    is_count_based = db.Column(db.Boolean, default=False)
    piece_count = db.Column(db.Integer, nullable=True)       # e.g., 2 rotis
    
    # Item-level calculated nutrition
    calories = db.Column(db.Float, default=0.0)
    protein = db.Column(db.Float, default=0.0)
    carbs = db.Column(db.Float, default=0.0)
    fat = db.Column(db.Float, default=0.0)
    fiber = db.Column(db.Float, default=0.0)
    
    # Geometric, Vision & Segmentation Properties
    depth_mm = db.Column(db.Float, default=0.0)
    area_cm2 = db.Column(db.Float, default=0.0)
    estimated_volume_cm3 = db.Column(db.Float, nullable=True)
    portion_confidence = db.Column(db.Float, nullable=True)
    depth_confidence = db.Column(db.Float, nullable=True)
    detector_confidence = db.Column(db.Float, nullable=True)
    bounding_box = db.Column(db.Text, nullable=True)  # JSON coordinates {x, y, width, height}
    mask_data = db.Column(db.Text, nullable=True)     # JSON segmentation mask {polygon, pixels, coveragePercentage}
    
    # Relationships
    meal_history = db.relationship("MealHistory", back_populates="foods")
    food_item = db.relationship("FoodItem", back_populates="detected_meals")
    menu_item = db.relationship("MenuMealItem", back_populates="detected_meals")
    
    def to_dict(self) -> dict:
        bbox = None
        if self.bounding_box:
            try:
                bbox = json.loads(self.bounding_box)
            except Exception:
                bbox = self.bounding_box
                
        mask = None
        if self.mask_data:
            try:
                mask = json.loads(self.mask_data)
            except Exception:
                mask = self.mask_data
                
        return {
            "id": self.id,
            "foodItemId": self.food_item_id,
            "menuItemId": self.menu_item_id,
            "foodName": self.food_name,
            "genericClass": self.generic_class,
            "detectedLabel": self.generic_class,
            "matchedMenuItem": self.menu_item.food_item.name if self.menu_item and self.menu_item.food_item else None,
            "userConfirmed": self.user_confirmed,
            "nutritionSource": self.nutrition_source,
            "estimatedWeight": round(self.estimated_weight, 1),
            "confidence": round(self.confidence, 2) if self.confidence is not None else None,
            "isCountBased": self.is_count_based,
            "pieceCount": self.piece_count,
            "calories": round(self.calories) if self.calories is not None else None,
            "protein": round(self.protein, 1) if self.protein is not None else None,
            "carbs": round(self.carbs, 1) if self.carbs is not None else None,
            "fat": round(self.fat, 1) if self.fat is not None else None,
            "fiber": round(self.fiber, 1) if self.fiber is not None else None,
            "depthMm": round(self.depth_mm, 1) if self.depth_mm else None,
            "areaCm2": round(self.area_cm2, 1) if self.area_cm2 else None,
            "estimatedVolume": round(self.estimated_volume_cm3, 1) if self.estimated_volume_cm3 is not None else None,
            "portionConfidence": round(self.portion_confidence, 3) if self.portion_confidence is not None else None,
            "depthConfidence": round(self.depth_confidence, 3) if self.depth_confidence is not None else None,
            "detectorConfidence": round(self.detector_confidence, 3) if self.detector_confidence is not None else None,
            "boundingBox": bbox,
            "maskData": mask,
        }
