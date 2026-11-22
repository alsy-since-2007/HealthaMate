import uuid
from datetime import datetime, timezone
from models import db
from utils.numeric import safe_float, safe_round, safe_scaled_round


class FoodItem(db.Model):
    """Food Item Catalog and Standard Nutrition Specification Model."""
    
    __tablename__ = "food_items"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(100), unique=True, nullable=False, index=True)
    category = db.Column(db.String(50), nullable=False)  # Rice, Dal, Sabji, Paneer, Non-Veg, Bread, Dairy, Snack, Dessert, Salad
    diet_type = db.Column(db.String(30), default="VEGETARIAN")  # VEGETARIAN, EGGETARIAN, NON_VEGETARIAN
    serving_size = db.Column(db.Float, default=100.0)  # g or ml
    serving_unit = db.Column(db.String(20), default="g")
    
    # Macronutrients per serving size
    calories = db.Column(db.Float, nullable=False)        # kcal
    protein = db.Column(db.Float, nullable=False)         # g
    carbohydrates = db.Column(db.Float, nullable=False)   # g
    fat = db.Column(db.Float, nullable=False)             # g
    fiber = db.Column(db.Float, nullable=False, default=0.0)  # g
    nutrition_available = db.Column(db.Boolean, nullable=False, default=False)
    
    # Micronutrients
    sodium = db.Column(db.Float, default=0.0)             # mg
    potassium = db.Column(db.Float, default=0.0)          # mg
    calcium = db.Column(db.Float, default=0.0)            # mg
    iron = db.Column(db.Float, default=0.0)               # mg
    sugar = db.Column(db.Float, default=0.0)              # g
    
    description = db.Column(db.Text, nullable=True)
    image_url = db.Column(db.String(255), nullable=True)
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    
    # Relationships
    menu_meal_items = db.relationship("MenuMealItem", back_populates="food_item", cascade="all, delete-orphan")
    detected_meals = db.relationship("DetectedMeal", back_populates="food_item")
    
    def calculate_nutrition_for_weight(self, weight_grams: float) -> dict:
        """Calculate proportional macros and micros for a custom portion weight."""
        weight = safe_float(weight_grams)
        serving_size = safe_float(self.serving_size)
        if weight is None:
            ratio = None
        elif serving_size is None or serving_size <= 0:
            ratio = 1.0
        else:
            ratio = weight / serving_size
            
        return {
            "foodName": self.name,
            "servingWeight": safe_round(weight, 1),
            "calories": safe_scaled_round(self.calories, ratio, 0),
            "protein": safe_scaled_round(self.protein, ratio, 1),
            "carbohydrates": safe_scaled_round(self.carbohydrates, ratio, 1),
            "fat": safe_scaled_round(self.fat, ratio, 1),
            "fiber": safe_scaled_round(self.fiber, ratio, 1),
            "sodium": safe_scaled_round(self.sodium, ratio, 1),
            "potassium": safe_scaled_round(self.potassium, ratio, 1),
            "calcium": safe_scaled_round(self.calcium, ratio, 1),
            "iron": safe_scaled_round(self.iron, ratio, 1),
            "sugar": safe_scaled_round(self.sugar, ratio, 1),
        }
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "dietType": self.diet_type,
            "servingSize": self.serving_size,
            "servingUnit": self.serving_unit,
            "calories": safe_round(self.calories, 0),
            "protein": safe_round(self.protein, 1),
            "carbohydrates": safe_round(self.carbohydrates, 1),
            "fat": safe_round(self.fat, 1),
            "fiber": safe_round(self.fiber, 1),
            "nutritionAvailable": self.nutrition_available,
            "sodium": self.sodium,
            "potassium": self.potassium,
            "calcium": self.calcium,
            "iron": self.iron,
            "sugar": self.sugar,
            "description": self.description,
            "imageUrl": self.image_url,
        }
        
    def __repr__(self) -> str:
        return f"<FoodItem {self.name} ({self.category})>"
