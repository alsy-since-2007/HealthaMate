from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

# Import models to ensure they are registered with SQLAlchemy
from models.user import User
from models.auth_session import AuthSession
from models.profile import Profile, HealthCondition, Allergy, FoodPreference, FavoriteFood
from models.food_item import FoodItem
from models.nutrition import NutritionData
from models.menu import MonthlyMenu, MenuDay, MenuMeal, MenuMealItem
from models.meal_history import MealHistory, DetectedMeal
from models.menu_detection_correction import MenuDetectionCorrection
from models.recommendation import Recommendation
from models.feedback_sample import FeedbackSample
from models.portion_estimation import FoodDensity, PortionScan, PortionScanItem, TrayCalibration
from models.intelligence_models import (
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
__all__ = [
    "db",
    "User",
    "AuthSession",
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
    "MenuDetectionCorrection",
    "MealHistory",
    "DetectedMeal",
    "Recommendation",
    "FeedbackSample",
    "FoodDensity",
    "PortionScan",
    "PortionScanItem",
    "TrayCalibration",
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
]
