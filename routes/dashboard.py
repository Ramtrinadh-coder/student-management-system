from flask import Blueprint, jsonify
from flask_login import login_required

from database import db_connection
from routes.common import json_safe


dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("")
@login_required
def dashboard():
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT
                  (SELECT COUNT(*) FROM students) AS students,
                  (SELECT COUNT(*) FROM students WHERE status='active') AS active_students,
                  (SELECT COUNT(*) FROM courses) AS courses,
                  (SELECT COUNT(*) FROM courses WHERE is_active=TRUE) AS active_courses,
                  (SELECT COUNT(*) FROM enrollments) AS enrollments,
                  (SELECT COUNT(*) FROM enrollments WHERE status='active') AS active_enrollments
                """
            )
            stats = cursor.fetchone()
            cursor.execute(
                """
                SELECT id, student_number, full_name, email, enrollment_date, status
                FROM students
                ORDER BY created_at DESC, id DESC
                LIMIT 8
                """
            )
            recent_students = cursor.fetchall()
            cursor.execute(
                """
                SELECT status, COUNT(*) AS total
                FROM students
                GROUP BY status
                ORDER BY status
                """
            )
            student_status = cursor.fetchall()
    return jsonify(
        stats=stats,
        recent_students=json_safe(recent_students),
        student_status=json_safe(student_status),
    )
