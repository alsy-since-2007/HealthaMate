import os
import unittest
from unittest.mock import patch

from services.detection_postprocessing_service import (
    aggregate_fruit_predictions,
    filter_duplicate_fruit_detections,
)
from utils.food_categories import is_rice_food


def fruit_prediction(box_id, food_class, x, weight, calories):
    return {
        "boxId": box_id,
        "foodClass": food_class,
        "mappedDish": food_class,
        "coordinates": {
            "x": x,
            "y": 10,
            "width": 10,
            "height": 10,
        },
        "estimatedWeight": weight,
        "estimatedVolume": weight / 0.8 if weight is not None else None,
        "confidence": 0.9,
        "confidencePercentage": 90,
        "calculatedNutrition": {
            "calories": calories,
            "protein": 1.0,
            "carbs": 12.0,
            "fat": 0.2,
            "fiber": 2.0,
            "nutritionAvailable": True,
            "nutritionSource": "food_database",
            "isEstimated": False,
        },
        "nutritionAvailable": True,
    }


class FoodCategoryTests(unittest.TestCase):
    def test_rice_classification_uses_exact_configured_labels(self):
        self.assertTrue(is_rice_food("FriedRice"))
        self.assertTrue(is_rice_food("Plain Rice"))
        self.assertFalse(is_rice_food("Rice Bowl"))
        self.assertFalse(is_rice_food("Fruit"))

    def test_rice_classification_can_be_configured(self):
        with patch.dict(os.environ, {"HEALTHMATE_RICE_FOOD_CLASSES": "Rice,Jeera Rice"}):
            self.assertTrue(is_rice_food("Jeera Rice"))
            self.assertFalse(is_rice_food("Poha"))


class FruitAggregationTests(unittest.TestCase):
    def test_duplicate_boxes_are_suppressed_but_separate_adjacent_fruits_remain(self):
        detections = [
            {"foodClass": "Banana", "confidence": 0.8, "coordinates": {"x1": 10, "y1": 10, "x2": 40, "y2": 40}},
            {"foodClass": "Banana", "confidence": 0.95, "coordinates": {"x1": 10, "y1": 10, "x2": 40, "y2": 40}},
            {"foodClass": "Banana", "confidence": 0.9, "coordinates": {"x1": 45, "y1": 10, "x2": 75, "y2": 40}},
            {"foodClass": "Grapes", "confidence": 0.9, "coordinates": {"x1": 10, "y1": 10, "x2": 40, "y2": 40}},
        ]

        filtered = filter_duplicate_fruit_detections(detections)

        self.assertEqual(len(filtered), 3)
        self.assertEqual(filtered[0]["confidence"], 0.95)
        self.assertEqual(filtered[1]["foodClass"], "Banana")
        self.assertEqual(filtered[2]["foodClass"], "Grapes")

    def test_aggregation_sums_quantity_weight_and_nutrients(self):
        predictions = [
            fruit_prediction("banana-1", "Banana", 10, 140, 70),
            fruit_prediction("banana-2", "Banana", 30, 155, 80),
            fruit_prediction("banana-3", "Banana", 50, 150, 78),
            fruit_prediction("grapes-1", "Grapes", 70, 90, 62),
        ]

        aggregated = aggregate_fruit_predictions(predictions)

        self.assertEqual(len(aggregated), 2)
        banana = aggregated[0]
        self.assertEqual(banana["quantity"], 3)
        self.assertEqual(banana["estimatedWeight"], 445)
        self.assertEqual(banana["calculatedNutrition"]["calories"], 228)
        self.assertEqual(len(banana["individualDetections"]), 3)
        self.assertEqual(aggregated[1]["quantity"], 1)

    def test_missing_individual_weight_is_not_added_as_zero(self):
        predictions = [
            fruit_prediction("banana-1", "Banana", 10, 140, 70),
            fruit_prediction("banana-2", "Banana", 30, None, 80),
        ]

        aggregated = aggregate_fruit_predictions(predictions)

        self.assertIsNone(aggregated[0]["estimatedWeight"])


if __name__ == "__main__":
    unittest.main()
