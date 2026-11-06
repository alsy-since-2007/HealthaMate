from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

# Import models to ensure they are registered with SQLAlchemy
from backend.models.user import User
from backend.models.profile import Profile, HealthCondition, Allergy, FoodPreference, FavoriteFood
from backend.models.food_item import FoodItem
from backend.models.nutrition import NutritionData
from backend.models.menu import MonthlyMenu, MenuDay, MenuMeal, MenuMealItem
from backend.models.meal_history import MealHistory, DetectedMeal
from backend.models.recommendation import Recommendation
from backend.models.feedback_sample import FeedbackSample
from backend.models.intelligence_models import (
    HealthScoreLog,
    MealScoreLog,
    HydrationLog,
    SleepLog,
    WeightLog,
    NutritionDeficiency,
    FoodWasteRecord,
    UserStreak,
    Achievement,
    AIChatMessage,
)
from backend.models.otp import OtpRequest

__all__ = [
    "db",
    "User",
    "Profile",
    "HealthCondition",
    "Allergy",
    "FoodPreference",
    "FavoriteFood",
    "FoodItem",
    "NutritionData",
    "MonthlyMenu",
    "MenuDay",
    "MenuMeal",
    "MenuMealItem",
    "MealHistory",
    "DetectedMeal",
    "Recommendation",
    "FeedbackSample",
    "HealthScoreLog",
    "MealScoreLog",
    "HydrationLog",
    "SleepLog",
    "WeightLog",
    "NutritionDeficiency",
    "FoodWasteRecord",
    "UserStreak",
    "Achievement",
    "AIChatMessage",
    "OtpRequest",
]
