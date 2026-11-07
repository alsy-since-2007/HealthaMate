import unittest
import importlib.util
from pathlib import Path

from flask import Flask
from models import AuthSession, User, db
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

    def tearDown(self):
        with self.app.app_context():
            user = User.query.filter_by(email=self.email).first()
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
        token = registration_data["token"]

        with self.app.app_context():
            user = User.query.filter_by(email=self.email).one()
            self.assertNotEqual(user.password_hash, "secure-password-2026")
            self.assertTrue(user.password_hash.startswith("$2"))
            self.assertTrue(user.check_password("secure-password-2026"))
            self.assertEqual(user.roll_number, "TEST-100")
            self.assertEqual(AuthSession.query.filter_by(user_id=user.id).count(), 1)

        login = self.client.post("/auth/login", json={
            "email": self.email,
            "password": "secure-password-2026",
        })
        self.assertEqual(login.status_code, 200)
        token = login.get_json()["data"]["token"]
        headers = {"Authorization": f"Bearer {token}"}

        current_user = self.client.get("/auth/me", headers=headers)
        self.assertEqual(current_user.status_code, 200)
        self.assertEqual(current_user.get_json()["data"]["user"]["rollNumber"], "TEST-100")

        logout = self.client.post("/auth/logout", headers=headers)
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 401)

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


if __name__ == "__main__":
    unittest.main()
