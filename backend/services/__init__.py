"""HealthMate Modular AI Services Layer.
This package encapsulates:
1. Food Detection Engine (YOLO)
2. Menu Intelligence Engine (IIM Sambalpur Mess Menu Resolution)
3. Food Segmentation Engine (Compartment & Polygon Masking)
4. Depth Estimation Engine (Height & Surface Topography)
5. Volume Estimation Engine (Tray Calibration & Mass Calculation)
6. Nutrition Calculation Engine (Macros & Micronutrient Proportions)
7. User Profile Service (Biometrics & Lifestyle Configuration)
8. Health Analysis Service (BMI, BMR, TDEE, Health Scores & Historical Analytics)
9. Recommendation Engine (Personalized Multi-Tiered Dietary Recommendations)
"""

from services.yolo_service import YOLOService
from services.menu_matching_service import MenuMatchingService
from services.segmentation_service import SegmentationService
from services.depth_estimation_service import DepthEstimationService
from services.volume_estimation_service import VolumeEstimationService
from services.nutrition_service import NutritionService
from services.user_profile_service import UserProfileService
from services.health_analysis_service import HealthAnalysisService
from services.recommendation_service import RecommendationService
from services.special_food_rules_service import SpecialFoodRulesService
from services.health_score_engine import HealthScoreEngine
from services.food_waste_service import FoodWasteService
from services.gamification_service import GamificationService
from services.future_menu_service import FutureMenuService
from services.ai_coach_service import AICoachService

__all__ = [
    "YOLOService",
    "MenuMatchingService",
    "SegmentationService",
    "DepthEstimationService",
    "VolumeEstimationService",
    "NutritionService",
    "UserProfileService",
    "HealthAnalysisService",
    "RecommendationService",
    "SpecialFoodRulesService",
    "HealthScoreEngine",
    "FoodWasteService",
    "GamificationService",
    "FutureMenuService",
    "AICoachService",
]
