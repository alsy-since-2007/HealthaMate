import unittest
import json
import base64
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from app import create_app
from models import AuthSession, db, User, MonthlyMenu, MenuDay, MenuMeal, MealHistory
from services.user_profile_service import UserProfileService


class HealthMateAPITestCase(unittest.TestCase):
    """Automated integration test suite for all HealthMate API endpoints."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app("testing")
        cls.client = cls.app.test_client()
        with cls.app.app_context():
            user = User.query.filter_by(email="test.api@iimsambalpur.ac.in").first()
            if user:
                AuthSession.query.filter_by(user_id=user.id).delete()
                db.session.delete(user)
                db.session.commit()
            today = datetime.now()
            menu = MonthlyMenu(
                month=today.month,
                year=today.year,
                title="API Test Menu",
                is_active=True,
            )
            menu_day = MenuDay(menu=menu, day_of_week=today.strftime("%A").upper())
            db.session.add_all([
                menu,
                MenuMeal(menu_day=menu_day, meal_type="BREAKFAST", start_time="07:30", end_time="09:30"),
                MenuMeal(menu_day=menu_day, meal_type="LUNCH", start_time="12:30", end_time="14:00"),
                MenuMeal(menu_day=menu_day, meal_type="SNACKS", start_time="16:30", end_time="17:30"),
                MenuMeal(menu_day=menu_day, meal_type="DINNER", start_time="19:30", end_time="21:00"),
            ])
            db.session.commit()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            user = User.query.filter_by(email="test.api@iimsambalpur.ac.in").first()
            if user:
                AuthSession.query.filter_by(user_id=user.id).delete()
                db.session.delete(user)
                db.session.commit()

    def setUp(self):
        email = "test.api@iimsambalpur.ac.in"
        if self._testMethodName == "test_03_auth_login":
            with self.app.app_context():
                user = User.query.filter_by(email=email).first()
                if user:
                    AuthSession.query.filter_by(user_id=user.id).delete()
                    db.session.delete(user)
                    db.session.commit()
            return

        with self.app.app_context():
            user_exists = User.query.filter_by(email=email).first() is not None
        if not user_exists:
            registration = self.client.post("/auth/register", json={
                "email": email,
                "name": "Test API User",
                "rollNumber": "TEST-API-001",
                "password": "TestPassword2026",
            })
            self.assertEqual(registration.status_code, 201, registration.get_json())

        login = self.client.post("/auth/login", json={
            "email": email,
            "password": "TestPassword2026",
        })
        self.assertEqual(login.status_code, 200, login.get_json())
        self.__class__.auth_token = login.get_json()["data"]["token"]
        with self.app.app_context():
            user = User.query.filter_by(email=email).one()
            UserProfileService.update_profile(user.id, {
                "age": 25,
                "gender": "OTHER",
                "height": 170,
                "weight": 65,
                "activityLevel": "MODERATELY_ACTIVE",
                "goalType": "MUSCLE_GAIN",
                "completeOnboarding": True,
            })
            MealHistory.query.filter_by(user_id=user.id).delete()
            db.session.add(MealHistory(
                user_id=user.id,
                meal_type="BREAKFAST",
                total_calories=450,
                total_protein=20,
                total_carbs=60,
                total_fat=12,
                total_fiber=5,
            ))
            db.session.commit()

    def test_01_root_endpoint(self):
        """GET / should return platform metadata and route catalog."""
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("HealthMate", data["platform"])
        self.assertIn("endpoints", data)

    def test_02_health_endpoint(self):
        """GET /health should return system status UP and database HEALTHY."""
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["status"], "UP")
        self.assertEqual(data["database"]["status"], "HEALTHY")
        self.assertEqual(data["aiPipelines"]["foodDetector"], "YOLO-Detection-Engine")

    def test_03_auth_login(self):
        """Register and sign in an institute student to obtain a JWT."""
        payload = {
            "email": "test.api@iimsambalpur.ac.in",
            "name": "Test API User",
            "rollNumber": "TEST-API-001",
            "password": "TestPassword2026",
        }
        registration = self.client.post("/auth/register", json=payload)
        self.assertEqual(registration.status_code, 201)
        registered_data = registration.get_json()
        self.assertTrue(registered_data["success"])
        self.assertIn("token", registered_data["data"])

        login = self.client.post("/auth/login", json={
            "email": payload["email"],
            "password": payload["password"],
        })
        self.assertEqual(login.status_code, 200)
        login_data = login.get_json()
        self.assertTrue(login_data["success"])
        self.__class__.auth_token = login_data["data"]["token"]

    def test_04_auth_rejects_duplicate_registration(self):
        """Registration rejects an email that already has an account."""
        res = self.client.post("/auth/register", json={
            "email": "test.api@iimsambalpur.ac.in",
            "name": "Test API User",
            "rollNumber": "TEST-API-001",
            "password": "TestPassword2026",
        })
        self.assertEqual(res.status_code, 409)

    def test_05_detect_pipeline(self):
        """POST /detect should run the 7-stage AI nutrition intelligence pipeline."""
        payload = {
            "mealType": "LUNCH",
            "dayOfWeek": "MONDAY",
            "saveToHistory": True,
        }
        image_path = Path(__file__).resolve().parents[2] / "Test_Images" / "1.jpeg"
        image_data = base64.b64encode(image_path.read_bytes()).decode("ascii")
        payload["imageUrl"] = f"data:image/jpeg;base64,{image_data}"
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        fake_detection = {
            "success": True,
            "foods": ["Roti"],
            "detections": [{
                "boxId": "api-test-roti",
                "foodClass": "Roti",
                "detectedClass": "Roti",
                "genericClass": "Roti",
                "confidence": 0.95,
                "confidencePercentage": 95,
                "coordinates": {"x": 20, "y": 20, "width": 80, "height": 60},
            }],
        }
        with patch(
            "routes.detect.get_yolo_service",
            return_value=type(
                "FakeYoloService",
                (),
                {"detect_food_classes": staticmethod(lambda **_kwargs: fake_detection)},
            )(),
        ):
            res = self.client.post("/detect", json=payload, headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        # Verify requested Module 1 output: "foods": ["Rice", "Dal", "VegetableCurry", ...]
        self.assertIn("foods", data)
        self.assertIsInstance(data["foods"], list)
        self.assertTrue(len(data["foods"]) > 0)
        # Verify total nutrition
        self.assertIn("totalNutrition", data)
        self.assertIn("calories", data["totalNutrition"])
        self.assertIn("protein", data["totalNutrition"])
        # Verify detailed predictions & menu matching
        self.assertIn("detailedPredictions", data)

    def test_06_nutrition_calculation(self):
        """POST /nutrition should calculate macros for exact dish and portion size."""
        payload = {
            "food_name": "Jeera Rice",
            "quantity": 180,
        }
        res = self.client.post("/nutrition", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["food_name"], "Jeera Rice")
        self.assertEqual(data["quantity"], 180.0)
        self.assertGreater(data["calories"], 200)
        self.assertGreater(data["protein"], 3.0)
        self.assertGreater(data["carbs"], 40.0)

    def test_07_menu_today(self):
        """GET /menu/today should return today's scheduled meals and times."""
        res = self.client.get("/menu/today")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("meals", data)
        self.assertTrue(len(data["meals"]) >= 3)

    def test_08_get_profile(self):
        """GET /profile should return user biometrics and calculated targets."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/profile", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("profile", data)
        self.assertIn("bmi", data["profile"])
        self.assertIn("targetCalories", data["profile"])
        self.assertIn("targetProtein", data["profile"])

    def test_09_update_profile(self):
        """POST /profile should update biometric values and recalculate health metrics."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        payload = {
            "weight": 74.0,
            "goalType": "MUSCLE_GAIN",
            "activityLevel": "VERY_ACTIVE",
            "conditions": [{"name": "None", "severity": "MILD"}],
        }
        res = self.client.post("/profile", json=payload, headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["profile"]["weight"], 74.0)
        self.assertEqual(data["profile"]["goalType"], "MUSCLE_GAIN")

    def test_10_meal_history(self):
        """GET /history should return aggregated daily totals and recent logged meals."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/history", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("history", data)
        self.assertIn("dailyTotals", data["history"])

    def test_11_recommendations(self):
        """GET /recommendations should return highly personalized dietary recommendations."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/recommendations", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("recommendations", data)
        self.assertTrue(len(data["recommendations"]) > 0)
        first_rec = data["recommendations"][0]
        self.assertIn("title", first_rec)
        self.assertIn("message", first_rec)
        self.assertIn("category", first_rec)

    def test_12_health_score(self):
        """GET /analytics/health-score should return 0-100 score with explanations."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/analytics/health-score", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("healthScore", data)
        self.assertIn("overallScore", data["healthScore"])
        self.assertIn("explanation", data["healthScore"])
        self.assertIn("improvementSuggestions", data["healthScore"])
        self.assertTrue(0 <= data["healthScore"]["overallScore"] <= 100)

    def test_13_meal_score_eval(self):
        """POST /analytics/meal-score should calculate 0-100 meal quality score with reasons."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        payload = {
            "mealType": "LUNCH",
            "macros": {
                "calories": 650.0,
                "protein": 28.0,
                "carbs": 85.0,
                "fat": 18.0,
                "fiber": 9.5,
            },
            "categories": ["Dal", "Paneer", "Salad"],
        }
        res = self.client.post("/analytics/meal-score", json=payload, headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("mealScore", data)
        self.assertIn("score", data["mealScore"])
        self.assertIn("reasons", data["mealScore"])
        self.assertTrue(len(data["mealScore"]["reasons"]) > 0)

    def test_14_hydration_logging(self):
        """POST and GET /analytics/hydration should log water intake and return hydration score."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        payload = {"amountMl": 500}
        post_res = self.client.post("/analytics/hydration", json=payload, headers=headers)
        self.assertEqual(post_res.status_code, 200)
        
        get_res = self.client.get("/analytics/hydration", headers=headers)
        self.assertEqual(get_res.status_code, 200)
        data = get_res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("consumedMl", data)
        self.assertIn("targetMl", data)
        self.assertIn("score", data)

    def test_15_sleep_logging(self):
        """POST and GET /analytics/sleep should log sleep duration and return recovery advice."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        payload = {
            "durationHours": 6.5,
            "quality": "FAIR",
            "notes": "Late night MBA assignment submission",
        }
        post_res = self.client.post("/analytics/sleep", json=payload, headers=headers)
        self.assertEqual(post_res.status_code, 200)
        
        get_res = self.client.get("/analytics/sleep", headers=headers)
        self.assertEqual(get_res.status_code, 200)
        data = get_res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("sleep", data)
        self.assertIn("durationHours", data["sleep"])
        self.assertIn("recoveryScore", data["sleep"])

    def test_16_photo_timeline(self):
        """GET /analytics/photo-timeline should return visual history with nutrition and meal scores."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/analytics/photo-timeline", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("timeline", data)

    def test_17_food_waste(self):
        """POST /food-waste and GET /food-waste should measure tray consumption and waste %."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        payload = {
            "initialWeightGrams": 550.0,
            "remainingWeightGrams": 45.0,
        }
        post_res = self.client.post("/food-waste", json=payload, headers=headers)
        self.assertEqual(post_res.status_code, 200)
        data = post_res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("foodWasteAnalysis", data)
        self.assertIn("wastePercentage", data["foodWasteAnalysis"])
        self.assertIn("wasteScore", data["foodWasteAnalysis"])
        self.assertAlmostEqual(data["foodWasteAnalysis"]["wastePercentage"], 8.2, places=1)

    def test_18_gamification(self):
        """GET /gamification should return healthy streaks, badges, and weekly goals."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/gamification", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("gamification", data)
        self.assertIn("streaks", data["gamification"])
        self.assertIn("badges", data["gamification"])
        self.assertIn("weeklyGoals", data["gamification"])

    def test_19_future_menu(self):
        """GET /future-menu should return proactive calorie banking and favorite dish alerts."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        res = self.client.get("/future-menu", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("futureMenuIntelligence", data)
        self.assertIn("targetDay", data["futureMenuIntelligence"])
        self.assertIn("strategies", data["futureMenuIntelligence"])
        self.assertIn("highProteinDishesTomorrow", data["futureMenuIntelligence"])

    def test_20_favorites(self):
        """POST, GET, and DELETE /favorites should manage student's favorite and disliked foods."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        # Add favorite food
        add_res = self.client.post("/favorites", json={"foodName": "Paneer Butter Masala", "isDisliked": False}, headers=headers)
        self.assertIn(add_res.status_code, [200, 201])
        
        # Get favorites
        get_res = self.client.get("/favorites", headers=headers)
        self.assertEqual(get_res.status_code, 200)
        data = get_res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("favoriteFoods", data)
        self.assertIn("dislikedFoods", data)

    def test_21_ai_coach(self):
        """POST /ai-coach should provide contextual campus nutrition answers and save chat history."""
        headers = {"Authorization": f"Bearer {getattr(self, 'auth_token', '')}"}
        payload = {"message": "Can I eat Jalebi today if I exceeded my lunch calories?"}
        post_res = self.client.post("/ai-coach", json=payload, headers=headers)
        self.assertEqual(post_res.status_code, 200)
        data = post_res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("answer", data)
        self.assertIn("response", data["answer"])
        self.assertIn("contextSnapshot", data["answer"])
        
        # Check history
        hist_res = self.client.get("/ai-coach/history", headers=headers)
        self.assertEqual(hist_res.status_code, 200)
        hist_data = hist_res.get_json()
        self.assertTrue(hist_data["success"])
        self.assertIn("history", hist_data)
        self.assertTrue(len(hist_data["history"]) > 0)


if __name__ == "__main__":
    unittest.main()
