import io
import json
import base64
import unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image

from app import create_app
import services.yolo_service as yolo_module
from services.yolo_service import YOLOService, get_yolo_service


class TestYOLOIntegration(unittest.TestCase):
    """End-to-End Test Suite for YOLO Model (best.pt) Integration into HealthMate."""

    @classmethod
    def sample_image_path(cls):
        return Path(__file__).resolve().parents[2] / "Test_Images" / "1.jpeg"

    @classmethod
    def sample_image_data_url(cls):
        content = cls.sample_image_path().read_bytes()
        return "data:image/jpeg;base64," + base64.b64encode(content).decode("ascii")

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
        """YOLO service loads the checked-in trained weights and their food classes."""
        srv = get_yolo_service()
        self.assertIsInstance(srv, YOLOService)
        info = srv.get_model_info()
        self.assertTrue(info["isLoaded"], f"Model not loaded from {info['modelPath']}")
        self.assertEqual(info["classesCount"], 78)
        self.assertIn("Roti", info["classes"].values())
        self.assertIn("Rice", info["classes"].values())
        self.assertIn("Dal", info["classes"].values())
        self.assertIn("Paneer", info["classes"].values())
        self.assertIn("Banana", info["classes"].values())
        self.assertIn("Grapes", info["classes"].values())
        self.assertIn("Fruit", info["classes"].values())

    def test_02_backend_startup_hook(self):
        """Health probes report model state without initializing the detector."""
        with patch.object(yolo_module, "_yolo_instance", None):
            res = self.client.get("/health")
            self.assertIsNone(yolo_module.get_yolo_service(load=False))
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["aiPipelines"]["yoloWeightsPresent"])
        self.assertFalse(data["aiPipelines"]["modelInitialized"])
        self.assertEqual(data["aiPipelines"]["status"], "AVAILABLE_NOT_INITIALIZED")
        self.assertEqual(data["aiPipelines"]["classesCount"], 0)

    def test_03_detect_json_payload(self):
        """Requirement 3, 5, 6, 7, 8, 10: POST /detect with JSON returns detected class, confidence, bounding box."""
        payload = {
            "mealType": "LUNCH",
            "dayOfWeek": "MONDAY",
            "imageUrl": self.sample_image_data_url(),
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
        img_io = io.BytesIO(self.sample_image_path().read_bytes())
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
        payload = {
            "imageUrl": self.sample_image_data_url(),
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
        img = Image.open(self.sample_image_path()).convert("RGB")
        dets = srv.predict(img)
        self.assertIsInstance(dets, list)
        self.assertTrue(len(dets) > 0)
        self.assertIn("detectedClass", dets[0])
        self.assertIn("confidence", dets[0])
        self.assertIn("boundingBox", dets[0])


if __name__ == "__main__":
    unittest.main()
