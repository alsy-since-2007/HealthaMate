import io
import json
import base64
import unittest
from pathlib import Path
from PIL import Image

from backend.app import create_app
from backend.services.yolo_service import YOLOService, get_yolo_service


class TestYOLOIntegration(unittest.TestCase):
    """End-to-End Test Suite for YOLO Model (best.pt) Integration into HealthMate."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app("testing")
        cls.client = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()

    @classmethod
    def tearDownClass(cls):
        cls.ctx.pop()

    def test_01_yolo_service_loading(self):
        """Requirement 1 & 2: YOLO service must load best.pt weights with 69 food classes."""
        srv = get_yolo_service()
        self.assertIsInstance(srv, YOLOService)
        info = srv.get_model_info()
        self.assertTrue(info["isLoaded"], f"Model not loaded from {info['modelPath']}")
        self.assertEqual(info["classesCount"], 69)
        self.assertIn("Roti", info["classes"].values())
        self.assertIn("Rice", info["classes"].values())
        self.assertIn("Dal", info["classes"].values())
        self.assertIn("Paneer", info["classes"].values())

    def test_02_backend_startup_hook(self):
        """Requirement 2: best.pt must be loaded at backend startup and surfaced in /health."""
        self.assertIn("yolo_service", self.app.extensions)
        yolo_ext = self.app.extensions["yolo_service"]
        self.assertTrue(yolo_ext.is_loaded)

        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["aiPipelines"]["yoloWeightsPresent"])
        self.assertEqual(data["aiPipelines"]["status"], "LOADED_BEST_PT")
        self.assertEqual(data["aiPipelines"]["classesCount"], 69)

    def test_03_detect_json_payload(self):
        """Requirement 3, 5, 6, 7, 8, 10: POST /detect with JSON returns detected class, confidence, bounding box."""
        payload = {
            "mealType": "LUNCH",
            "dayOfWeek": "MONDAY",
            "saveToHistory": False,
        }
        res = self.client.post("/detect", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])

        # Check top-level arrays
        self.assertIn("foods", data)
        self.assertIsInstance(data["foods"], list)
        self.assertTrue(len(data["foods"]) > 0)

        # Requirement 6: Return Detected Class, Confidence, Bounding Box
        self.assertIn("detections", data)
        self.assertTrue(len(data["detections"]) > 0)
        first_det = data["detections"][0]
        self.assertIn("detectedClass", first_det)
        self.assertIn("confidence", first_det)
        self.assertIn("boundingBox", first_det)
        self.assertIn("coordinates", first_det)

        # Bounding box coordinates structure
        bbox = first_det["boundingBox"]
        self.assertIn("x", bbox)
        self.assertIn("y", bbox)
        self.assertIn("width", bbox)
        self.assertIn("height", bbox)

        # Requirement 7 & 8: Detection review screen support
        self.assertIn("detailedPredictions", data)
        first_pred = data["detailedPredictions"][0]
        self.assertIn("boxId", first_pred)
        self.assertIn("foodClass", first_pred)
        self.assertIn("estimatedWeight", first_pred)
        self.assertIn("mappedDish", first_pred)
        self.assertIn("calculatedNutrition", first_pred)

        # Requirement 10: Nutrition and recommendation pipeline intact
        self.assertIn("totalNutrition", data)
        self.assertIn("calories", data["totalNutrition"])
        self.assertIn("protein", data["totalNutrition"])
        self.assertIn("carbs", data["totalNutrition"])
        self.assertIn("fat", data["totalNutrition"])
        self.assertIn("fiber", data["totalNutrition"])

    def test_04_detect_multipart_file_upload(self):
        """Requirement 4: POST /detect accepts image file upload via multipart/form-data."""
        # Create an in-memory sample JPEG image
        img = Image.new("RGB", (640, 640), color=(180, 140, 100))
        img_io = io.BytesIO()
        img.save(img_io, "JPEG")
        img_io.seek(0)

        data = {
            "image": (img_io, "test_tray.jpg"),
            "mealType": "LUNCH",
            "dayOfWeek": "WEDNESDAY",
            "saveToHistory": "false",
        }
        res = self.client.post("/detect", data=data, content_type="multipart/form-data")
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertTrue(body["success"])
        self.assertIn("imageUrl", body)
        self.assertTrue(body["imageUrl"].startswith("/uploads/"))
        self.assertTrue(len(body["detections"]) > 0)
        self.assertIn("detectedClass", body["detections"][0])
        self.assertIn("boundingBox", body["detections"][0])

    def test_05_detect_base64_data_url(self):
        """Requirement 4: POST /detect accepts base64 data URI (camera snapshot / gallery)."""
        img = Image.new("RGB", (320, 320), color=(120, 200, 150))
        img_io = io.BytesIO()
        img.save(img_io, "JPEG")
        b64_str = "data:image/jpeg;base64," + base64.b64encode(img_io.getvalue()).decode("utf-8")

        payload = {
            "imageUrl": b64_str,
            "mealType": "DINNER",
            "dayOfWeek": "FRIDAY",
            "saveToHistory": False,
        }
        res = self.client.post("/detect", json=payload)
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertTrue(body["success"])
        self.assertTrue(body["imageUrl"].startswith("/uploads/"))
        self.assertTrue(len(body["detections"]) > 0)
        self.assertIn("detectedClass", body["detections"][0])
        self.assertIn("confidence", body["detections"][0])
        self.assertIn("boundingBox", body["detections"][0])

    def test_06_yolo_direct_predict_method(self):
        """Requirement 1: YOLOService.predict() directly returns detections."""
        srv = get_yolo_service()
        img = Image.new("RGB", (640, 640), color=(200, 180, 160))
        dets = srv.predict(img)
        self.assertIsInstance(dets, list)
        self.assertTrue(len(dets) > 0)
        self.assertIn("detectedClass", dets[0])
        self.assertIn("confidence", dets[0])
        self.assertIn("boundingBox", dets[0])


if __name__ == "__main__":
    unittest.main()
