import os
import unittest

os.environ.setdefault("SECRET_KEY", "test-only-secret-key")

from app import app


class ApiSecurityTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_api_health_is_public(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok"})

    def test_private_routes_require_authentication(self):
        for path in ("/api/auth/me", "/api/dashboard", "/api/students"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 401)
                self.assertIn("error", response.get_json())

    def test_mutation_without_csrf_token_is_rejected(self):
        response = self.client.post(
            "/api/auth/login",
            json={"email": "admin@example.com", "password": "not-a-real-password"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.get_json())

    def test_invalid_login_input_is_rejected_before_database_access(self):
        token_response = self.client.get("/api/auth/csrf-token")
        token = token_response.get_json()["csrf_token"]
        response = self.client.post(
            "/api/auth/login",
            json={"email": "not-an-email", "password": "long-enough-password"},
            headers={"X-CSRFToken": token},
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["error"], "Enter a valid email address.")


if __name__ == "__main__":
    unittest.main()
