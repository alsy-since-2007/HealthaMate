import unittest
import json
from backend.app import create_app
from backend.models import db, User, OtpRequest


class HealthMateAuthOtpTestCase(unittest.TestCase):
    """Integration test suite for persistent OTP authentication and account creation."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app("testing")
        cls.client = cls.app.test_client()
        with cls.app.app_context():
            User.query.filter_by(email="student.otp@iimsambalpur.ac.in").delete()
            OtpRequest.query.filter_by(email="student.otp@iimsambalpur.ac.in").delete()
            db.session.commit()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            User.query.filter_by(email="student.otp@iimsambalpur.ac.in").delete()
            OtpRequest.query.filter_by(email="student.otp@iimsambalpur.ac.in").delete()
            db.session.commit()

    def test_01_send_otp_domain_restriction(self):
        """Reject registration from non-institutional email addresses."""
        res = self.client.post(
            "/auth/send-otp",
            json={"email": "hacker@gmail.com"},
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertFalse(data["success"])
        self.assertIn("Access restricted", data["error"])

    def test_02_send_otp_success_and_db_persistence(self):
        """Dispatches OTP and persists in SQLite database table otp_requests."""
        test_email = "student.otp@iimsambalpur.ac.in"
        res = self.client.post(
            "/auth/send-otp",
            json={
                "email": test_email,
                "name": "OTP Test User",
                "rollNumber": "TEST-001",
                "diet": "VEGETARIAN",
            },
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        preview_code = data["data"]["previewCode"]
        self.assertEqual(len(preview_code), 6)

        with self.app.app_context():
            otp_req = OtpRequest.query.filter_by(email=test_email, is_used=False).first()
            self.assertIsNotNone(otp_req)
            self.assertEqual(otp_req.code, preview_code)
            self.assertEqual(otp_req.get_metadata().get("diet"), "VEGETARIAN")

    def test_03_verify_otp_invalid_code(self):
        """Entering incorrect code increments attempts and returns remaining attempts."""
        test_email = "student.otp@iimsambalpur.ac.in"
        res = self.client.post(
            "/auth/verify-otp",
            json={"email": test_email, "code": "000000"},
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertFalse(data["success"])
        self.assertIn("attempt(s) remaining", data["error"])

    def test_04_verify_otp_success_account_creation(self):
        """Verifying with correct code creates user account and profile, returns JWT."""
        test_email = "student.otp@iimsambalpur.ac.in"
        with self.app.app_context():
            otp_req = OtpRequest.query.filter_by(email=test_email, is_used=False).first()
            code = otp_req.code

        res = self.client.post(
            "/auth/verify-otp",
            json={"email": test_email, "code": code},
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertTrue(data["data"]["isNewUser"])
        self.assertIn("token", data["data"])
        self.assertEqual(data["data"]["user"]["name"], "OTP Test User")
        self.assertEqual(data["data"]["user"]["profile"]["dietPreference"], "VEGETARIAN")

        # Test replay prevention
        replay_res = self.client.post(
            "/auth/verify-otp",
            json={"email": test_email, "code": code},
        )
        self.assertEqual(replay_res.status_code, 400)

    def test_05_demo_login_evaluator_personas(self):
        """Verify demo login creates/retrieves personas and issues tokens."""
        res = self.client.post("/auth/demo-login", json={"persona": "admin"})
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["data"]["user"]["role"], "ADMIN")
        self.assertIn("token", data["data"])


if __name__ == "__main__":
    unittest.main()
