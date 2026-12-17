import mysql.connector
from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from database import db_connection
from routes.common import conflict, json_safe, page_result
from routes.validation import (
    InputError,
    date_value,
    enum_value,
    integer_value,
    json_payload,
    optional_text,
    pagination_args,
)


enrollments_bp = Blueprint("enrollments", __name__, url_prefix="/api/enrollments")
_STATUSES = ("active", "completed", "withdrawn")


def _enrollment_fields(payload: dict):
    return (
        integer_value(payload.get("student_id"), "student_id"),
        integer_value(payload.get("course_id"), "course_id"),
        date_value(payload, "enrollment_date"),
        enum_value(payload.get("status", "active"), "status", _STATUSES),
        optional_text(payload, "notes", maximum=500),
    )


@enrollments_bp.get("")
@login_required
def list_enrollments():
    page, page_size = pagination_args()
    filters = []
    params: list = []
    for query_name, column in (
        ("student_id", "e.student_id"),
        ("course_id", "e.course_id"),
    ):
        value = request.args.get(query_name)
        if value:
            filters.append(f"{column} = %s")
            params.append(integer_value(value, query_name))
    status = request.args.get("status")
    if status:
        filters.append("e.status = %s")
        params.append(enum_value(status, "status", _STATUSES))
    search = request.args.get("search", "").strip()
    if len(search) > 100:
        raise InputError("search must be at most 100 characters.")
    if search:
        like = f"%{search}%"
        filters.append("(s.full_name LIKE %s OR s.student_number LIKE %s OR c.course_name LIKE %s)")
        params.extend((like, like, like))
    where = f"WHERE {' AND '.join(filters)}" if filters else ""
    offset = (page - 1) * page_size

    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                f"""
                SELECT COUNT(*) AS total
                FROM enrollments e
                JOIN students s ON s.id=e.student_id
                JOIN courses c ON c.id=e.course_id
                {where}
                """,
                tuple(params),
            )
            total = cursor.fetchone()["total"]
            cursor.execute(
                f"""
                SELECT e.id, e.student_id, e.course_id, e.enrollment_date, e.status, e.notes,
                       e.created_at, s.student_number, s.full_name AS student_name,
                       c.course_code, c.course_name
                FROM enrollments e
                JOIN students s ON s.id=e.student_id
                JOIN courses c ON c.id=e.course_id
                {where}
                ORDER BY e.created_at DESC, e.id DESC
                LIMIT %s OFFSET %s
                """,
                tuple(params + [page_size, offset]),
            )
            items = cursor.fetchall()
    return page_result(items, total, page, page_size)


@enrollments_bp.get("/<int:enrollment_id>")
@login_required
def get_enrollment(enrollment_id: int):
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT e.id, e.student_id, e.course_id, e.enrollment_date, e.status, e.notes,
                       e.created_at, s.student_number, s.full_name AS student_name,
                       c.course_code, c.course_name
                FROM enrollments e
                JOIN students s ON s.id=e.student_id
                JOIN courses c ON c.id=e.course_id
                WHERE e.id=%s
                """,
                (enrollment_id,),
            )
            enrollment = cursor.fetchone()
    if enrollment is None:
        return jsonify(error="Enrollment not found."), 404
    return jsonify(enrollment=json_safe(enrollment))


@enrollments_bp.post("")
@login_required
def create_enrollment():
    fields = _enrollment_fields(json_payload())
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT s.status AS student_status, c.is_active AS course_active
                FROM students s
                JOIN courses c ON c.id=%s
                WHERE s.id=%s
                """,
                (fields[1], fields[0]),
            )
            eligible = cursor.fetchone()
            if eligible is None:
                return jsonify(error="Student or course not found."), 404
            if eligible["student_status"] != "active" or not eligible["course_active"]:
                return jsonify(error="Only active students and courses can be enrolled."), 409
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO enrollments (
                      student_id, course_id, enrollment_date, status, notes, created_by
                    ) VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    fields + (int(current_user.get_id()),),
                )
                enrollment_id = cursor.lastrowid
                connection.commit()
        except mysql.connector.IntegrityError as error:
            if error.errno == 1062:
                return conflict("This student is already enrolled in this course.")
            if error.errno == 1452:
                return jsonify(error="Student or course not found."), 404
            raise
    return jsonify(id=enrollment_id, status="created"), 201


@enrollments_bp.put("/<int:enrollment_id>")
@login_required
def update_enrollment(enrollment_id: int):
    fields = _enrollment_fields(json_payload())
    try:
        with db_connection() as connection:
            if fields[3] == "active":
                with connection.cursor(dictionary=True) as cursor:
                    cursor.execute(
                        """
                        SELECT s.status AS student_status, c.is_active AS course_active
                        FROM students s
                        JOIN courses c ON c.id=%s
                        WHERE s.id=%s
                        """,
                        (fields[1], fields[0]),
                    )
                    eligible = cursor.fetchone()
                    if eligible is None:
                        return jsonify(error="Student or course not found."), 404
                    if eligible["student_status"] != "active" or not eligible["course_active"]:
                        return jsonify(error="Only active students and courses can be enrolled."), 409
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE enrollments
                    SET student_id=%s, course_id=%s, enrollment_date=%s, status=%s, notes=%s
                    WHERE id=%s
                    """,
                    fields + (enrollment_id,),
                )
                if cursor.rowcount == 0:
                    cursor.execute("SELECT id FROM enrollments WHERE id=%s", (enrollment_id,))
                    if cursor.fetchone() is None:
                        return jsonify(error="Enrollment not found."), 404
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("This student is already enrolled in this course.")
        if error.errno == 1452:
            return jsonify(error="Student or course not found."), 404
        raise
    return jsonify(status="updated")


@enrollments_bp.delete("/<int:enrollment_id>")
@login_required
def delete_enrollment(enrollment_id: int):
    with db_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM enrollments WHERE id=%s", (enrollment_id,))
            if cursor.rowcount == 0:
                return jsonify(error="Enrollment not found."), 404
            connection.commit()
    return jsonify(status="deleted")
