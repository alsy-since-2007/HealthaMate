import uuid
from datetime import datetime, timezone
from backend.models import db


class NutritionData(db.Model):
    """Nutrition Data Record Model storing benchmark nutritional values per dish."""
    
    __tablename__ = "nutrition_data"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    food_name = db.Column(db.String(100), unique=True, nullable=False, index=True)
    serving_size = db.Column(db.Float, nullable=False, default=100.0)
    serving_unit = db.Column(db.String(20), default="g")
    calories = db.Column(db.Float, nullable=False)
    protein = db.Column(db.Float, nullable=False)
    carbs = db.Column(db.Float, nullable=False)
    fat = db.Column(db.Float, nullable=False)
    fiber = db.Column(db.Float, nullable=False, default=0.0)
    category = db.Column(db.String(50), nullable=True)
    diet_type = db.Column(db.String(30), default="VEGETARIAN")
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def calculate_for_portion(self, portion_grams: float) -> dict:
        """Calculate nutritional breakdown for given portion size."""
        factor = portion_grams / (self.serving_size if self.serving_size > 0 else 100.0)
        return {
            "foodName": self.food_name,
            "portionGrams": round(portion_grams, 1),
            "calories": round(self.calories * factor),
            "protein": round(self.protein * factor, 1),
            "carbs": round(self.carbs * factor, 1),
            "fat": round(self.fat * factor, 1),
            "fiber": round(self.fiber * factor, 1),
        }
        
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "foodName": self.food_name,
            "servingSize": self.serving_size,
            "servingUnit": self.serving_unit,
            "calories": round(self.calories),
            "protein": round(self.protein, 1),
            "carbs": round(self.carbs, 1),
            "fat": round(self.fat, 1),
            "fiber": round(self.fiber, 1),
            "category": self.category,
            "dietType": self.diet_type,
        }
