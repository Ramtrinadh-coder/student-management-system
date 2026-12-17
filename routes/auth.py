import hmac
from typing import Any

import mysql.connector
from flask import Blueprint, jsonify, session
from flask_login import UserMixin, current_user, login_user, logout_user, login_required
from flask_wtf.csrf import generate_csrf
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config
from database import db_connection
from routes.validation import InputError, json_payload, required_text, valid_email


auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")
_REGISTRATION_LOCK = "student_management_admin_bootstrap"


class Admin(UserMixin):
    def __init__(self, admin_id: int, full_name: str, email: str, is_active: bool = True):
        self.id = str(admin_id)
        self.full_name = full_name
        self.email = email
        self.is_active = is_active

    @classmethod
    def from_row(cls, row: dict[str, Any]) -> "Admin":
        return cls(row["id"], row["full_name"], row["email"], bool(row["is_active"]))

    def to_dict(self) -> dict[str, str]:
        return {"id": self.id, "full_name": self.full_name, "email": self.email}


def _password_value(payload: dict[str, Any], *, minimum: int) -> str:
    password = payload.get("password")
    if not isinstance(password, str) or not minimum <= len(password) <= 128:
        if minimum == 1:
            raise InputError("Password is required and must be at most 128 characters.")
        raise InputError("Password must be between 12 and 128 characters.")
    return password


@auth_bp.get("/csrf-token")
def csrf_token():
    return jsonify(csrf_token=generate_csrf())


@auth_bp.get("/status")
def registration_status():
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute("SELECT COUNT(*) AS admin_count FROM admins")
            has_admins = cursor.fetchone()["admin_count"] > 0
    return jsonify(has_admins=has_admins)


@auth_bp.get("/me")
def me():
    if not current_user.is_authenticated:
        return jsonify(error="Authentication required."), 401
    return jsonify(user=current_user.to_dict())


@auth_bp.post("/register")
def register():
    payload = json_payload()
    full_name = required_text(payload, "full_name", maximum=120)
    email = valid_email(required_text(payload, "email", maximum=254))
    password = _password_value(payload, minimum=12)
    registration_key = required_text(payload, "registration_key", maximum=256)

    configured_key = Config.ADMIN_REGISTRATION_KEY
    if not configured_key or configured_key == "generate-a-private-registration-code":
        return jsonify(error="Admin registration is not configured on this server."), 503
    if not hmac.compare_digest(
        registration_key.encode("utf-8"),
        configured_key.encode("utf-8"),
    ):
        return jsonify(error="The registration code is not valid."), 403

    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT GET_LOCK(%s, 5)", (_REGISTRATION_LOCK,))
                lock_result = cursor.fetchone()
            if not lock_result or lock_result[0] != 1:
                return jsonify(error="Admin registration is busy. Please try again."), 503

            try:
                with connection.cursor(dictionary=True) as cursor:
                    cursor.execute("SELECT COUNT(*) AS admin_count FROM admins")
                    if cursor.fetchone()["admin_count"] > 0:
                        return jsonify(error="Initial admin registration is already complete."), 409

                    cursor.execute(
                        """
                        INSERT INTO admins (full_name, email, password_hash)
                        VALUES (%s, %s, %s)
                        """,
                        (full_name, email, generate_password_hash(password)),
                    )
                    admin_id = cursor.lastrowid
                    connection.commit()
            finally:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT RELEASE_LOCK(%s)", (_REGISTRATION_LOCK,))
                    cursor.fetchone()

    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return jsonify(error="An admin with this email already exists."), 409
        raise

    admin = Admin(admin_id, full_name, email)
    session.clear()
    login_user(admin)
    return jsonify(user=admin.to_dict()), 201


@auth_bp.post("/login")
def login():
    payload = json_payload()
    email = valid_email(required_text(payload, "email", maximum=254))
    password = _password_value(payload, minimum=1)

    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT id, full_name, email, password_hash, is_active
                FROM admins
                WHERE email = %s
                """,
                (email,),
            )
            row = cursor.fetchone()

    if (
        row is None
        or not row["is_active"]
        or not check_password_hash(row["password_hash"], password)
    ):
        return jsonify(error="Email or password is incorrect."), 401

    admin = Admin.from_row(row)
    session.clear()
    login_user(admin)
    return jsonify(user=admin.to_dict())


@auth_bp.post("/logout")
@login_required
def logout():
    logout_user()
    session.clear()
    return jsonify(status="ok")
