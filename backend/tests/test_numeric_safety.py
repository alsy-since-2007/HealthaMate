import unittest

from models import FoodItem
from services.nutrition_service import NutritionService
from services.volume_estimation_service import VolumeEstimationService
from utils.numeric import safe_round, safe_scaled_round


class NumericSafetyTests(unittest.TestCase):
    def test_safe_round_preserves_missing_and_invalid_values(self):
        self.assertIsNone(safe_round(None))
        self.assertIsNone(safe_round("not a number"))
        self.assertIsNone(safe_scaled_round(None, 2))
        self.assertEqual(safe_round(1.256, 2), 1.26)

    def test_safe_round_handles_values_with_failing_float_conversion(self):
        class InvalidNumber:
            def __float__(self):
                raise RuntimeError("conversion failed")

        self.assertIsNone(safe_round(InvalidNumber()))

    def test_volume_estimation_keeps_missing_geometry_as_none(self):
        estimate = VolumeEstimationService.estimate_volumes_and_weights(
            [{"boxId": "rice", "foodClass": "Rice", "areaCm2": None}],
            [{
                "boxId": "rice",
                "areaCm2": None,
                "averageDepthCm": None,
                "depthConfidence": None,
                "detectorConfidence": None,
                "pixelCoverage": None,
            }],
            density_table=[
                {"key": "rice", "label": "Rice", "densityGPerCm3": None},
                {"key": "default", "label": "Other Food", "densityGPerCm3": 1.0},
            ],
        )[0]

        self.assertIsNone(estimate["areaCm2"])
        self.assertIsNone(estimate["volumeCm3"])
        self.assertIsNone(estimate["estimatedWeight"])
        self.assertEqual(estimate["detectorConfidence"], 0.0)

    def test_nutrition_serializers_keep_missing_values_without_rounding(self):
        food = FoodItem(
            name="Unspecified Food",
            category="Other",
            calories=None,
            protein=None,
            carbohydrates=None,
            fat=None,
            fiber=None,
        )
        serialized = food.to_dict()
        self.assertIsNone(serialized["calories"])
        self.assertIsNone(serialized["protein"])

        calculated = food.calculate_nutrition_for_weight(None)
        self.assertIsNone(calculated["servingWeight"])
        self.assertIsNone(calculated["calories"])
        self.assertIsNone(calculated["protein"])

        unavailable = NutritionService.calculate_dish_nutrition("Unspecified Food", None)
        self.assertIsNone(unavailable["weightGrams"])
        self.assertIsNone(unavailable["calories"])

    def test_tray_nutrition_handles_missing_item_weight(self):
        totals = NutritionService.calculate_tray_nutrition(
            [{"dishName": "Unknown dish", "weight": None}]
        )
        self.assertFalse(totals["nutritionAvailable"])
        self.assertIsNone(totals["calories"])
        self.assertIsNone(totals["protein"])


if __name__ == "__main__":
    unittest.main()
