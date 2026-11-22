import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app import create_app
from config import ProductionConfig
from models import db


class DatabaseStartupConfigTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database_index = 0
        self.addCleanup(self.temp_dir.cleanup)

    def create_production_app(self, database_url):
        self.database_index += 1
        fallback_uri = (
            f"sqlite:///{(Path(self.temp_dir.name) / f'fallback-{self.database_index}.db').as_posix()}"
        )
        with patch.object(ProductionConfig, "SQLITE_FALLBACK_URI", fallback_uri):
            with patch.dict(os.environ):
                if database_url is None:
                    os.environ.pop("DATABASE_URL", None)
                else:
                    os.environ["DATABASE_URL"] = database_url
                app = create_app("production")
                self.addCleanup(self.dispose_database, app)
                return app, fallback_uri

    @staticmethod
    def dispose_database(app):
        with app.app_context():
            db.engine.dispose()

    def test_missing_and_placeholder_database_urls_start_with_sqlite_fallback(self):
        for value in (None, "", " ", "null", "undefined"):
            with self.subTest(database_url=value):
                app, fallback_uri = self.create_production_app(value)
                self.assertEqual(app.config["SQLALCHEMY_DATABASE_URI"], fallback_uri)
                self.assertEqual(app.config["DATABASE_PROVIDER"], "SQLITE")
                self.assertEqual(app.config["DATABASE_URL_SOURCE"], "SQLite fallback")
                self.assertTrue(app.config["DATABASE_FALLBACK"])

    def test_valid_database_url_starts_without_fallback(self):
        app, _ = self.create_production_app("sqlite:///:memory:")
        self.assertEqual(app.config["SQLALCHEMY_DATABASE_URI"], "sqlite:///:memory:")
        self.assertEqual(app.config["DATABASE_PROVIDER"], "SQLITE")
        self.assertEqual(app.config["DATABASE_URL_SOURCE"], "DATABASE_URL")
        self.assertFalse(app.config["DATABASE_FALLBACK"])


if __name__ == "__main__":
    unittest.main()
