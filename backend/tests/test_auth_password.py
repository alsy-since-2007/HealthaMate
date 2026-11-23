import unittest
import importlib.util
from pathlib import Path

from flask import Flask
from config import Config
from database.seed_admin import ADMIN_EMAIL, LEGACY_ADMIN_EMAIL, ensure_admin_account
from models import AuthSession, User, db
from routes.analytics import analytics_bp
from routes.profile import profile_bp
from routes.recommendations import recommendations_bp
from services.user_profile_service import UserProfileService
from sqlalchemy.pool import StaticPool

auth_route_path = Path(__file__).resolve().parents[1] / "routes" / "auth.py"
auth_route_spec = importlib.util.spec_from_file_location("healthmate_auth_routes", auth_route_path)
auth_route_module = importlib.util.module_from_spec(auth_route_spec)
auth_route_spec.loader.exec_module(auth_route_module)
auth_bp = auth_route_module.auth_bp


class PasswordAuthenticationTestCase(unittest.TestCase):
    email = "password.auth.test@iimsambalpur.ac.in"

    @classmethod
    def setUpClass(cls):
        cls.app = Flask(__name__)
        cls.app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite:///:memory:",
            SQLALCHEMY_ENGINE_OPTIONS={"poolclass": StaticPool},
            JWT_SECRET_KEY="test-jwt-secret-that-is-at-least-32-bytes-long",
            JWT_EXPIRATION_HOURS=1,
        )
        db.init_app(cls.app)
        cls.app.register_blueprint(auth_bp)
        cls.app.register_blueprint(analytics_bp)
        cls.app.register_blueprint(profile_bp)
        cls.app.register_blueprint(recommendations_bp)
        with cls.app.app_context():
            db.create_all()
        cls.client = cls.app.test_client()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            db.session.remove()
            db.drop_all()
            db.engine.dispose()

    def setUp(self):
        with self.app.app_context():
            user = User.query.filter_by(email=self.email).first()
            if user:
                AuthSession.query.filter_by(user_id=user.id).delete()
                db.session.delete(user)
                db.session.commit()

    def test_deployed_frontend_origin_is_allowed_by_cors_config(self):
        self.assertIn("https://healthmate-alsy2.vercel.app", Config.CORS_ORIGINS)

    def tearDown(self):
        with self.app.app_context():
            for email in (self.email, ADMIN_EMAIL):
                user = User.query.filter_by(email=email).first()
                if user:
                    AuthSession.query.filter_by(user_id=user.id).delete()
                    db.session.delete(user)
                    db.session.commit()

    def test_domain_and_password_validation(self):
        wrong_domain = self.client.post("/auth/register", json={
            "email": "person@example.com",
            "name": "Student",
            "rollNumber": "TEST-100",
            "password": "validpassword",
        })
        self.assertEqual(wrong_domain.status_code, 400)

        short_password = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Student",
            "rollNumber": "TEST-100",
            "password": "short",
        })
        self.assertEqual(short_password.status_code, 400)

    def test_register_login_session_and_logout(self):
        registration = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Auth Test Student",
            "rollNumber": "TEST-100",
            "password": "secure-password-2026",
        })
        self.assertEqual(registration.status_code, 201)
        registration_data = registration.get_json()["data"]
        self.assertIn("token", registration_data)
        profile_data = registration_data["user"]["profile"]
        self.assertFalse(profile_data["onboardingComplete"])
        self.assertIsNone(profile_data["height"])
        self.assertIsNone(profile_data["weight"])
        self.assertIsNone(profile_data["bmi"])
        self.assertIsNone(profile_data["targetCalories"])
        token = registration_data["token"]

        with self.app.app_context():
            user = User.query.filter_by(email=self.email).one()
            self.assertNotEqual(user.password_hash, "secure-password-2026")
            self.assertTrue(user.password_hash.startswith("$2"))
            self.assertTrue(user.check_password("secure-password-2026"))
            self.assertEqual(user.roll_number, "TEST-100")
            self.assertEqual(AuthSession.query.filter_by(user_id=user.id).count(), 1)

    def test_profile_metrics_are_created_only_after_onboarding(self):
        registration = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Auth Test Student",
            "rollNumber": "TEST-100",
            "password": "secure-password-2026",
        })
        self.assertEqual(registration.status_code, 201)

        with self.app.app_context():
            user = User.query.filter_by(email=self.email).one()
            profile = UserProfileService.get_or_create_profile(user.id)
            self.assertFalse(profile.onboarding_complete)
            self.assertIsNone(profile.bmi)
            self.assertIsNone(profile.health_score)

            completed = UserProfileService.update_profile(user.id, {
                "age": 25,
                "gender": "OTHER",
                "height": 170,
                "weight": 65,
                "activityLevel": "MODERATELY_ACTIVE",
                "goalType": "MUSCLE_GAIN",
                "completeOnboarding": True,
            })
            self.assertTrue(completed.onboarding_complete)
            self.assertGreater(completed.bmi, 0)
            self.assertGreater(completed.bmr, 0)
            self.assertGreater(completed.tdee, 0)
            self.assertGreater(completed.health_score, 0)

        login = self.client.post("/auth/login", json={
            "email": self.email,
            "password": "secure-password-2026",
        })
        self.assertEqual(login.status_code, 200)
        login_data = login.get_json()["data"]
        self.assertTrue(login_data["token"])
        self.assertEqual(login_data["user"]["role"], "STUDENT")
        token = login_data["token"]
        headers = {"Authorization": f"Bearer {token}"}

        current_user = self.client.get("/auth/me", headers=headers)
        self.assertEqual(current_user.status_code, 200)
        self.assertEqual(current_user.get_json()["data"]["user"]["rollNumber"], "TEST-100")

        logout = self.client.post("/auth/logout", headers=headers)
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 401)

    def test_health_score_distinguishes_onboarding_from_missing_daily_activity(self):
        registration = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Auth Test Student",
            "rollNumber": "TEST-100",
            "password": "secure-password-2026",
        })
        self.assertEqual(registration.status_code, 201)
        registration_data = registration.get_json()["data"]
        headers = {"Authorization": f"Bearer {registration_data['token']}"}

        incomplete_score = self.client.get("/analytics/health-score", headers=headers)
        self.assertEqual(incomplete_score.status_code, 409)

        with self.app.app_context():
            user = User.query.filter_by(email=self.email).one()
            profile = UserProfileService.update_profile(user.id, {
                "age": 25,
                "gender": "OTHER",
                "height": 170,
                "weight": 65,
                "activityLevel": "MODERATELY_ACTIVE",
                "goalType": "MUSCLE_GAIN",
                "completeOnboarding": True,
            })
            expected_profile_score = profile.health_score

        login = self.client.post("/auth/login", json={
            "email": self.email,
            "password": "secure-password-2026",
        })
        self.assertEqual(login.status_code, 200)
        logged_in_headers = {
            "Authorization": f"Bearer {login.get_json()['data']['token']}"
        }

        saved_profile = self.client.get("/profile", headers=logged_in_headers)
        self.assertEqual(saved_profile.status_code, 200)
        self.assertTrue(saved_profile.get_json()["profile"]["onboardingComplete"])

        completed_score = self.client.get(
            "/analytics/health-score",
            headers=logged_in_headers,
        )
        self.assertEqual(completed_score.status_code, 200)
        score_data = completed_score.get_json()["healthScore"]
        self.assertEqual(score_data["overallScore"], expected_profile_score)
        self.assertEqual(score_data["scoreType"], "profile")

    def test_seeded_admin_password_is_hashed_and_login_issues_jwt(self):
        test_password = "test-admin-password"
        with self.app.app_context():
            legacy_admin = User(
                email=LEGACY_ADMIN_EMAIL,
                name="Legacy administrator",
                role="STUDENT",
                is_active=True,
            )
            legacy_admin.set_password("old-test-password")
            db.session.add(legacy_admin)
            db.session.commit()

            ensure_admin_account(test_password)
            admin = User.query.filter_by(email=ADMIN_EMAIL).one()
            self.assertEqual(admin.role, "ADMIN")
            self.assertEqual(admin.id, legacy_admin.id)
            self.assertEqual(User.query.filter_by(email=LEGACY_ADMIN_EMAIL).count(), 0)
            self.assertNotEqual(admin.password_hash, test_password)
            self.assertTrue(admin.password_hash.startswith("$2"))
            self.assertTrue(admin.check_password(test_password))

            response = self.client.post("/auth/login", json={
                "email": ADMIN_EMAIL,
                "password": test_password,
            })
            self.assertEqual(response.status_code, 200)
            response_data = response.get_json()["data"]
            self.assertTrue(response_data["token"])
            self.assertEqual(response_data["user"]["role"], "ADMIN")
            current_user = self.client.get(
                "/auth/me",
                headers={"Authorization": f"Bearer {response_data['token']}"},
            )
            self.assertEqual(current_user.status_code, 200)
            self.assertEqual(current_user.get_json()["data"]["user"]["role"], "ADMIN")

    def test_duplicate_account_and_invalid_password(self):
        registration = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Auth Test Student",
            "rollNumber": "TEST-100",
            "password": "secure-password-2026",
        })
        self.assertEqual(registration.status_code, 201)

        duplicate = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Duplicate Student",
            "rollNumber": "TEST-101",
            "password": "secure-password-2026",
        })
        self.assertEqual(duplicate.status_code, 409)

        invalid_login = self.client.post("/auth/login", json={
            "email": self.email,
            "password": "incorrect-password",
        })
        self.assertEqual(invalid_login.status_code, 401)

    def test_incomplete_profile_has_no_fabricated_metrics_or_recommendations(self):
        registration = self.client.post("/auth/register", json={
            "email": self.email,
            "name": "Auth Test Student",
            "rollNumber": "TEST-100",
            "password": "secure-password-2026",
        })
        self.assertEqual(registration.status_code, 201)
        token = registration.get_json()["data"]["token"]
        headers = {"Authorization": f"Bearer {token}"}

        hydration = self.client.get("/analytics/hydration", headers=headers)
        self.assertEqual(hydration.status_code, 200)
        self.assertIsNone(hydration.get_json()["consumedMl"])
        self.assertIsNone(hydration.get_json()["targetMl"])
        self.assertIsNone(hydration.get_json()["score"])
        self.assertIsNone(hydration.get_json()["hydrationPercentage"])

        sleep = self.client.get("/analytics/sleep", headers=headers)
        self.assertEqual(sleep.status_code, 200)
        self.assertIsNone(sleep.get_json()["sleep"])

        health_score = self.client.get("/analytics/health-score", headers=headers)
        self.assertEqual(health_score.status_code, 409)

        recommendations = self.client.get("/recommendations", headers=headers)
        self.assertEqual(recommendations.status_code, 200)
        self.assertEqual(recommendations.get_json()["recommendations"], [])


if __name__ == "__main__":
    unittest.main()
