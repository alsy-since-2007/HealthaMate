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

from backend.services.yolo_service import YOLOService
from backend.services.menu_matching_service import MenuMatchingService
from backend.services.segmentation_service import SegmentationService
from backend.services.depth_estimation_service import DepthEstimationService
from backend.services.volume_estimation_service import VolumeEstimationService
from backend.services.nutrition_service import NutritionService
from backend.services.user_profile_service import UserProfileService
from backend.services.health_analysis_service import HealthAnalysisService
from backend.services.recommendation_service import RecommendationService
from backend.services.special_food_rules_service import SpecialFoodRulesService
from backend.services.health_score_engine import HealthScoreEngine
from backend.services.food_waste_service import FoodWasteService
from backend.services.gamification_service import GamificationService
from backend.services.future_menu_service import FutureMenuService
from backend.services.ai_coach_service import AICoachService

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
