import unittest
from unittest.mock import patch

from app import create_app
from models import PortionScan, PortionScanItem, db


class PortionScanRouteTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app("testing")
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()

    def test_scan_persists_portion_metrics_without_history_and_limits_debug_to_admin(self):
        class FakeYoloService:
            classes_count = 1

            @staticmethod
            def detect_food_classes(**_kwargs):
                return {
                    "success": True,
                    "foods": ["Rice"],
                    "detections": [{
                        "boxId": "rice-1",
                        "foodClass": "Rice",
                        "detectedClass": "Rice",
                        "genericClass": "Rice",
                        "confidence": 0.92,
                        "confidencePercentage": 92,
                        "coordinates": {
                            "x": 20,
                            "y": 20,
                            "width": 30,
                            "height": 30,
                        },
                        "compartmentSlot": "comp_large_rice",
                    }],
                }

        fallback_depth_result = {
            "depthMap": None,
            "depthConfidence": 0.0,
            "modelAvailable": False,
            "modelId": "test-depth-model",
            "fallbackReason": "Test fallback",
            "imageWidth": 100,
            "imageHeight": 100,
            "trayBounds": None,
            "trayBoundaryConfidence": 0.0,
        }

        with (
            patch("routes.detect.get_yolo_service", return_value=FakeYoloService()),
            patch(
                "routes.detect.depth_engine.estimate_depth_map",
                return_value=fallback_depth_result,
            ),
        ):
            response = self.client.post(
                "/detect",
                json={
                    "mealType": "LUNCH",
                    "dayOfWeek": "MONDAY",
                    "saveToHistory": False,
                    "debugMode": True,
                },
            )

        self.assertEqual(response.status_code, 200, response.get_json())
        payload = response.get_json()
        self.assertNotIn("debugDepthMapOverlay", payload)
        self.assertEqual(
            payload["portionEstimation"]["fallbackNotice"],
            "Depth model unavailable. Using fallback portion estimation.",
        )

        with self.app.app_context():
            scan = db.session.get(PortionScan, payload["portionScanId"])
            self.assertIsNotNone(scan)
            self.assertFalse(scan.depth_model_available)
            self.assertEqual(scan.fallback_reason, "Test fallback")
            item = PortionScanItem.query.filter_by(scan_id=scan.id).one()
            self.assertGreater(item.estimated_volume_cm3, 0)
            self.assertGreater(item.estimated_weight_g, 0)
            self.assertIsNotNone(item.portion_confidence)
            self.assertEqual(item.depth_confidence, 0)
            self.assertEqual(item.detector_confidence, 0.92)

        settings_response = self.client.get("/detect/portion-settings")
        self.assertEqual(settings_response.status_code, 403)


if __name__ == "__main__":
    unittest.main()
