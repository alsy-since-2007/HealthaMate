import unittest
import time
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
                    "imageUrl": "https://example.test/tray.jpg",
                    "saveToHistory": False,
                    "debugMode": True,
                },
            )

        self.assertEqual(response.status_code, 200, response.get_json())
        payload = response.get_json()
        self.assertNotIn("debugDepthMapOverlay", payload)
        self.assertEqual(
            set(payload["timings"]),
            {
                "imageDecodeMs",
                "yoloMs",
                "depthMs",
                "menuMatchingMs",
                "nutritionMs",
                "responseBuildMs",
                "totalMs",
            },
        )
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

    def test_depth_timeout_uses_area_fallback_and_returns_json(self):
        class FakeYoloService:
            classes_count = 1

            @staticmethod
            def detect_food_classes(**_kwargs):
                return {
                    "success": True,
                    "foods": ["Rice"],
                    "detections": [{
                        "boxId": "rice-timeout",
                        "foodClass": "Rice",
                        "detectedClass": "Rice",
                        "genericClass": "Rice",
                        "confidence": 0.9,
                        "coordinates": {"x": 20, "y": 20, "width": 30, "height": 30},
                    }],
                }

        def slow_depth(*_args, **_kwargs):
            time.sleep(0.05)
            return {}

        with (
            patch("routes.detect.get_yolo_service", return_value=FakeYoloService()),
            patch("routes.detect.DEPTH_TIMEOUT_SECONDS", 0.001),
            patch("routes.detect.depth_engine.estimate_depth_map", side_effect=slow_depth),
        ):
            response = self.client.post(
                "/detect",
                json={
                    "mealType": "LUNCH",
                    "dayOfWeek": "MONDAY",
                    "imageUrl": "https://example.test/tray.jpg",
                    "saveToHistory": False,
                },
            )
        time.sleep(0.06)

        self.assertEqual(response.status_code, 200, response.get_json())
        payload = response.get_json()
        self.assertTrue(payload["success"])
        self.assertEqual(
            payload["portionEstimation"]["fallbackReason"],
            "depth_estimation_timeout",
        )
        self.assertEqual(
            payload["volumeEstimates"][0]["estimationMethod"],
            "AREA_ONLY_FALLBACK",
        )

    def test_non_rice_scan_skips_depth_and_groups_supported_fruits(self):
        class FakeYoloService:
            classes_count = 3

            @staticmethod
            def detect_food_classes(**_kwargs):
                return {
                    "success": True,
                    "foods": ["Banana", "Grapes"],
                    "detections": [
                        {
                            "boxId": "banana-1",
                            "foodClass": "Banana",
                            "detectedClass": "Banana",
                            "genericClass": "Banana",
                            "confidence": 0.94,
                            "coordinates": {"x": 10, "y": 10, "width": 15, "height": 20},
                        },
                        {
                            "boxId": "banana-2",
                            "foodClass": "Banana",
                            "detectedClass": "Banana",
                            "genericClass": "Banana",
                            "confidence": 0.92,
                            "coordinates": {"x": 35, "y": 10, "width": 15, "height": 20},
                        },
                        {
                            "boxId": "grapes-1",
                            "foodClass": "Grapes",
                            "detectedClass": "Grapes",
                            "genericClass": "Grapes",
                            "confidence": 0.90,
                            "coordinates": {"x": 60, "y": 10, "width": 15, "height": 20},
                        },
                    ],
                }

        with (
            patch("routes.detect.get_yolo_service", return_value=FakeYoloService()),
            patch("routes.detect.depth_engine.estimate_depth_map") as estimate_depth,
            patch("routes.detect.depth_engine.measure_regions") as measure_regions,
        ):
            response = self.client.post(
                "/detect",
                json={
                    "mealType": "LUNCH",
                    "dayOfWeek": "MONDAY",
                    "imageUrl": "https://example.test/tray.jpg",
                    "saveToHistory": False,
                },
            )

        self.assertEqual(response.status_code, 200, response.get_json())
        estimate_depth.assert_not_called()
        measure_regions.assert_not_called()
        payload = response.get_json()
        self.assertEqual(
            [(item["foodClass"], item["quantity"]) for item in payload["detailedPredictions"]],
            [("Banana", 2), ("Grapes", 1)],
        )
        self.assertEqual(len(payload["detections"]), 3)
        self.assertIn("skipped for non-rice", payload["portionEstimation"]["fallbackNotice"])

    def test_mixed_food_scan_measures_only_rice_regions(self):
        class FakeYoloService:
            classes_count = 2

            @staticmethod
            def detect_food_classes(**_kwargs):
                return {
                    "success": True,
                    "foods": ["Rice", "Banana"],
                    "detections": [
                        {
                            "boxId": "rice",
                            "foodClass": "Rice",
                            "detectedClass": "Rice",
                            "genericClass": "Rice",
                            "confidence": 0.95,
                            "coordinates": {"x": 10, "y": 20, "width": 25, "height": 30},
                        },
                        {
                            "boxId": "banana",
                            "foodClass": "Banana",
                            "detectedClass": "Banana",
                            "genericClass": "Banana",
                            "confidence": 0.90,
                            "coordinates": {"x": 60, "y": 20, "width": 20, "height": 25},
                        },
                    ],
                }

        depth_result = {
            "depthMap": None,
            "depthConfidence": 0.0,
            "modelAvailable": False,
            "modelId": "test-depth-model",
            "fallbackReason": "depth_model_unavailable",
            "imageWidth": 640,
            "imageHeight": 480,
            "trayBounds": None,
            "trayBoundaryConfidence": 0.0,
        }

        with (
            patch("routes.detect.get_yolo_service", return_value=FakeYoloService()),
            patch(
                "routes.detect.depth_engine.estimate_depth_map",
                return_value=depth_result,
            ) as estimate_depth,
            patch(
                "routes.detect.depth_engine.measure_regions",
                return_value=[],
            ) as measure_regions,
        ):
            response = self.client.post(
                "/detect",
                json={
                    "mealType": "LUNCH",
                    "dayOfWeek": "MONDAY",
                    "imageUrl": "https://example.test/tray.jpg",
                    "saveToHistory": False,
                },
            )

        self.assertEqual(response.status_code, 200, response.get_json())
        estimate_depth.assert_called_once()
        measured_detections = measure_regions.call_args.args[0]
        self.assertEqual([item["foodClass"] for item in measured_detections], ["Rice"])

    def test_yolo_timeout_returns_specific_json_error(self):
        class SlowYoloService:
            classes_count = 1

            @staticmethod
            def detect_food_classes(**_kwargs):
                time.sleep(0.05)
                return {"success": True, "foods": [], "detections": []}

        with (
            patch("routes.detect.get_yolo_service", return_value=SlowYoloService()),
            patch("routes.detect.YOLO_TIMEOUT_SECONDS", 0.001),
        ):
            response = self.client.post(
                "/detect",
                json={
                    "mealType": "LUNCH",
                    "dayOfWeek": "MONDAY",
                    "imageUrl": "https://example.test/tray.jpg",
                    "saveToHistory": False,
                },
            )
        time.sleep(0.06)

        self.assertEqual(response.status_code, 504)
        self.assertEqual(response.get_json(), {
            "success": False,
            "error": "YOLO_TIMEOUT",
        })

    def test_invalid_json_returns_json_user_error(self):
        response = self.client.post(
            "/detect",
            data="{",
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json(), {
            "success": False,
            "error": "A valid JSON object is required.",
        })

    def test_invalid_base64_image_returns_json_error(self):
        response = self.client.post(
            "/detect",
            json={
                "mealType": "LUNCH",
                "imageUrl": "data:image/jpeg;base64,not-valid-base64!",
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json(), {
            "success": False,
            "error": "INVALID_IMAGE",
        })


if __name__ == "__main__":
    unittest.main()
