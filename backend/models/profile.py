import uuid
from datetime import datetime, timezone
from backend.models import db


class Profile(db.Model):
    """User Profile and Health Metrics Model."""
    
    __tablename__ = "profiles"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    # Biometric Data
    age = db.Column(db.Integer, nullable=False, default=24)
    gender = db.Column(db.String(10), nullable=False, default="MALE")  # MALE, FEMALE, OTHER
    height = db.Column(db.Float, nullable=False, default=175.0)  # cm
    weight = db.Column(db.Float, nullable=False, default=70.0)   # kg
    
    # Lifestyle & Goals
    activity_level = db.Column(db.String(30), default="MODERATELY_ACTIVE")
    # SEDENTARY, LIGHTLY_ACTIVE, MODERATELY_ACTIVE, VERY_ACTIVE, EXTREMELY_ACTIVE
    water_intake_target = db.Column(db.Float, default=3000.0)  # ml
    sleep_duration = db.Column(db.Float, default=7.5)          # hours
    goal_type = db.Column(db.String(30), default="MAINTENANCE")
    # WEIGHT_LOSS, WEIGHT_GAIN, FAT_LOSS, MUSCLE_GAIN, MAINTENANCE
    diet_preference = db.Column(db.String(30), default="VEGETARIAN")
    # VEGETARIAN, EGGETARIAN, NON_VEGETARIAN
    religious_preference = db.Column(db.String(50), default="NONE")
    # NONE, HINDU_FASTING_VRAT, SATTVIC, JAIN_NO_ROOT, HALAL, KOSHER
    
    # Health Engine Calculated Targets
    bmi = db.Column(db.Float, default=22.8)
    bmi_category = db.Column(db.String(20), default="NORMAL")  # UNDERWEIGHT, NORMAL, OVERWEIGHT, OBESE
    bmr = db.Column(db.Float, default=1650.0)                  # Mifflin-St Jeor basal metabolic rate (kcal)
    tdee = db.Column(db.Float, default=2450.0)                 # Total daily energy expenditure (kcal)
    target_calories = db.Column(db.Float, default=2450.0)      # Daily Target kcal
    target_protein = db.Column(db.Float, default=120.0)        # g
    target_carbs = db.Column(db.Float, default=310.0)          # g
    target_fat = db.Column(db.Float, default=68.0)             # g
    target_fiber = db.Column(db.Float, default=35.0)           # g
    
    # Overall Performance Scores
    health_score = db.Column(db.Integer, default=85)           # 0 - 100
    nutrition_score = db.Column(db.Integer, default=80)        # 0 - 100
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    
    # Relationships
    user = db.relationship("User", back_populates="profile")
    conditions = db.relationship("HealthCondition", back_populates="profile", cascade="all, delete-orphan")
    allergies = db.relationship("Allergy", back_populates="profile", cascade="all, delete-orphan")
    preferences = db.relationship("FoodPreference", back_populates="profile", cascade="all, delete-orphan")
    favorite_foods = db.relationship("FavoriteFood", back_populates="profile", cascade="all, delete-orphan")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "userId": self.user_id,
            "age": self.age,
            "gender": self.gender,
            "height": self.height,
            "weight": self.weight,
            "activityLevel": self.activity_level,
            "waterIntakeTarget": self.water_intake_target,
            "sleepDuration": self.sleep_duration,
            "goalType": self.goal_type,
            "dietPreference": self.diet_preference,
            "religiousPreference": self.religious_preference or "NONE",
            "bmi": round(self.bmi, 1) if self.bmi else 0.0,
            "bmiCategory": self.bmi_category,
            "bmr": round(self.bmr) if self.bmr else 0,
            "tdee": round(self.tdee) if self.tdee else 0,
            "targetCalories": round(self.target_calories) if self.target_calories else 0,
            "targetProtein": round(self.target_protein, 1) if self.target_protein else 0.0,
            "targetCarbs": round(self.target_carbs, 1) if self.target_carbs else 0.0,
            "targetFat": round(self.target_fat, 1) if self.target_fat else 0.0,
            "targetFiber": round(self.target_fiber, 1) if self.target_fiber else 0.0,
            "healthScore": self.health_score,
            "nutritionScore": self.nutrition_score,
            "conditions": [c.to_dict() for c in self.conditions],
            "allergies": [a.to_dict() for a in self.allergies],
            "foodPreferences": [p.to_dict() for p in self.preferences],
            "favoriteFoods": [f.to_dict() for f in self.favorite_foods if not f.is_disliked],
            "dislikedFoods": [f.to_dict() for f in self.favorite_foods if f.is_disliked],
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }


class HealthCondition(db.Model):
    """User Medical / Health Condition Model (e.g., Diabetes, Hypertension, PCOS, Thyroid)."""
    
    __tablename__ = "health_conditions"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id = db.Column(db.String(36), db.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    name = db.Column(db.String(100), nullable=False)  # e.g., Diabetes, Hypertension, Thyroid, PCOS
    severity = db.Column(db.String(20), default="MILD")  # MILD, MODERATE, SEVERE
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    profile = db.relationship("Profile", back_populates="conditions")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "severity": self.severity,
            "notes": self.notes,
        }


class Allergy(db.Model):
    """User Dietary Allergy Model (e.g., Milk, Gluten, Soy, Peanuts, Egg, Tree Nuts)."""
    
    __tablename__ = "allergies"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id = db.Column(db.String(36), db.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    profile = db.relationship("Profile", back_populates="allergies")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
        }


class FoodPreference(db.Model):
    """Dietary and Culinary Preferences Model."""
    
    __tablename__ = "food_preferences"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id = db.Column(db.String(36), db.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    spice_level = db.Column(db.String(20), default="MEDIUM")  # MILD, MEDIUM, SPICY
    preferred_cuisine = db.Column(db.String(50), default="NORTH_INDIAN")
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    profile = db.relationship("Profile", back_populates="preferences")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "spiceLevel": self.spice_level,
            "preferredCuisine": self.preferred_cuisine,
        }


class FavoriteFood(db.Model):
    """User Favorite or Disliked Foods Model with Frequency Tracking."""
    
    __tablename__ = "favorite_foods"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id = db.Column(db.String(36), db.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    food_name = db.Column(db.String(100), nullable=False)
    is_disliked = db.Column(db.Boolean, default=False)  # True = Disliked, False = Favorite
    frequency_count = db.Column(db.Integer, default=1)   # Most frequently eaten foods tracker
    last_eaten_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    profile = db.relationship("Profile", back_populates="favorite_foods")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "foodName": self.food_name,
            "isDisliked": self.is_disliked,
            "frequencyCount": self.frequency_count,
            "lastEatenAt": self.last_eaten_at.isoformat() if self.last_eaten_at else None,
        }
