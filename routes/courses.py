import mysql.connector
from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from database import db_connection
from routes.common import conflict, json_safe
from routes.validation import (
    InputError,
    boolean_value,
    integer_value,
    json_payload,
    optional_text,
    required_text,
)


courses_bp = Blueprint("courses", __name__, url_prefix="/api/courses")


def _course_fields(payload: dict):
    return (
        required_text(payload, "course_code", maximum=30).upper(),
        required_text(payload, "course_name", maximum=160),
        optional_text(payload, "description", maximum=5000),
        integer_value(payload.get("credits", 3), "credits", maximum=60),
        boolean_value(payload.get("is_active", True), "is_active"),
    )


@courses_bp.get("")
@login_required
def list_courses():
    search = request.args.get("search", "").strip()
    if len(search) > 100:
        raise InputError("search must be at most 100 characters.")
    active_only = request.args.get("active_only") == "true"
    filters = []
    params: list = []
    if search:
        like = f"%{search}%"
        filters.append("(course_code LIKE %s OR course_name LIKE %s)")
        params.extend((like, like))
    if active_only:
        filters.append("is_active = TRUE")
    where = f"WHERE {' AND '.join(filters)}" if filters else ""
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                f"""
                SELECT c.id, c.course_code, c.course_name, c.description, c.credits,
                       c.is_active, c.created_at,
                       COUNT(e.id) AS enrollment_count
                FROM courses c
                LEFT JOIN enrollments e ON e.course_id = c.id
                {where}
                GROUP BY c.id
                ORDER BY c.course_name, c.id
                """,
                tuple(params),
            )
            courses = cursor.fetchall()
    return jsonify(items=json_safe(courses))


@courses_bp.get("/<int:course_id>")
@login_required
def get_course(course_id: int):
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT c.id, c.course_code, c.course_name, c.description, c.credits,
                       c.is_active, c.created_at, COUNT(e.id) AS enrollment_count
                FROM courses c
                LEFT JOIN enrollments e ON e.course_id = c.id
                WHERE c.id=%s
                GROUP BY c.id
                """,
                (course_id,),
            )
            course = cursor.fetchone()
    if course is None:
        return jsonify(error="Course not found."), 404
    return jsonify(course=json_safe(course))


@courses_bp.post("")
@login_required
def create_course():
    payload = json_payload()
    fields = _course_fields(payload)
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO courses (
                      course_code, course_name, description, credits, is_active, created_by
                    ) VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    fields + (int(current_user.get_id()),),
                )
                course_id = cursor.lastrowid
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("Course code is already in use.")
        raise
    return jsonify(id=course_id, status="created"), 201


@courses_bp.put("/<int:course_id>")
@login_required
def update_course(course_id: int):
    fields = _course_fields(json_payload())
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE courses
                    SET course_code=%s, course_name=%s, description=%s,
                        credits=%s, is_active=%s
                    WHERE id=%s
                    """,
                    fields + (course_id,),
                )
                if cursor.rowcount == 0:
                    cursor.execute("SELECT id FROM courses WHERE id=%s", (course_id,))
                    if cursor.fetchone() is None:
                        return jsonify(error="Course not found."), 404
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("Course code is already in use.")
        raise
    return jsonify(status="updated")


@courses_bp.delete("/<int:course_id>")
@login_required
def delete_course(course_id: int):
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("DELETE FROM courses WHERE id=%s", (course_id,))
                if cursor.rowcount == 0:
                    return jsonify(error="Course not found."), 404
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1451:
            return conflict("Course has enrollments; deactivate it instead of deleting it.")
        raise
    return jsonify(status="deleted")
