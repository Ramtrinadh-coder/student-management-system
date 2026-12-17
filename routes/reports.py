from flask import Blueprint, jsonify, request
from flask_login import login_required

from database import db_connection
from routes.common import json_safe
from routes.grades import grade_for_percentage
from routes.validation import integer_value


reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.get("/students")
@login_required
def student_report():
    course_id = request.args.get("course_id")
    params: tuple = ()
    filter_sql = ""
    if course_id:
        filter_sql = "WHERE e.course_id=%s"
        params = (integer_value(course_id, "course_id"),)
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                f"""
                SELECT s.id, s.student_number, s.full_name, s.email, s.status,
                       s.enrollment_date, GROUP_CONCAT(
                         DISTINCT CONCAT(c.course_code, ' - ', c.course_name)
                         ORDER BY c.course_name SEPARATOR ', '
                       ) AS courses
                FROM students s
                LEFT JOIN enrollments e ON e.student_id=s.id
                LEFT JOIN courses c ON c.id=e.course_id
                {filter_sql}
                GROUP BY s.id
                ORDER BY s.full_name, s.student_number
                """,
                params,
            )
            rows = cursor.fetchall()
    return jsonify(items=json_safe(rows))


@reports_bp.get("/course-enrollment")
@login_required
def course_enrollment_report():
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT c.id, c.course_code, c.course_name, c.is_active,
                       COUNT(e.id) AS total_enrollments,
                       SUM(CASE WHEN e.status='active' THEN 1 ELSE 0 END) AS active_enrollments,
                       SUM(CASE WHEN e.status='completed' THEN 1 ELSE 0 END) AS completed_enrollments,
                       SUM(CASE WHEN e.status='withdrawn' THEN 1 ELSE 0 END) AS withdrawn_enrollments
                FROM courses c
                LEFT JOIN enrollments e ON e.course_id=c.id
                GROUP BY c.id
                ORDER BY c.course_name
                """
            )
            rows = cursor.fetchall()
    return jsonify(items=json_safe(rows))


@reports_bp.get("/academic-performance")
@login_required
def academic_performance_report():
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT e.id AS enrollment_id, s.student_number, s.full_name AS student_name,
                       c.course_code, c.course_name, COUNT(ar.id) AS assessment_count,
                       COALESCE(SUM(ar.marks_obtained), 0) AS total_marks,
                       COALESCE(SUM(ar.maximum_marks), 0) AS maximum_marks,
                       CASE WHEN COALESCE(SUM(ar.maximum_marks), 0)=0 THEN NULL
                            ELSE ROUND(100 * SUM(ar.marks_obtained) /
                                       SUM(ar.maximum_marks), 2)
                       END AS percentage
                FROM enrollments e
                JOIN students s ON s.id=e.student_id
                JOIN courses c ON c.id=e.course_id
                LEFT JOIN academic_records ar ON ar.enrollment_id=e.id
                GROUP BY e.id, s.id, s.student_number, s.full_name,
                         c.id, c.course_code, c.course_name
                ORDER BY c.course_name, s.full_name
                """
            )
            rows = cursor.fetchall()
    items = []
    for row in rows:
        row["grade"] = grade_for_percentage(row["percentage"])
        items.append(json_safe(row))
    return jsonify(items=items)
