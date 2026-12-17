from datetime import date

import mysql.connector
from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from database import db_connection
from routes.common import conflict, json_safe, page_result
from routes.validation import (
    InputError,
    date_value,
    enum_value,
    json_payload,
    optional_text,
    pagination_args,
    required_text,
    valid_email,
)


students_bp = Blueprint("students", __name__, url_prefix="/api/students")
_GENDERS = ("female", "male", "other", "prefer_not_to_say")
_STATUSES = ("active", "inactive", "graduated")


def _student_fields(payload: dict):
    student_number = required_text(payload, "student_number", maximum=30)
    full_name = required_text(payload, "full_name", maximum=160)
    email = valid_email(required_text(payload, "email", maximum=254))
    phone = optional_text(payload, "phone", maximum=32)
    address = optional_text(payload, "address", maximum=500)
    date_of_birth = date_value(payload, "date_of_birth", required=False)
    if date_of_birth is not None and date_of_birth >= date.today():
        raise InputError("Date of birth must be in the past.")
    enrollment_date = date_value(payload, "enrollment_date")
    gender_value = payload.get("gender")
    gender = (
        None
        if gender_value in (None, "")
        else enum_value(gender_value, "gender", _GENDERS)
    )
    status = enum_value(payload.get("status", "active"), "status", _STATUSES)
    return (
        student_number,
        full_name,
        email,
        phone,
        gender,
        date_of_birth,
        address,
        enrollment_date,
        status,
    )


@students_bp.get("")
@login_required
def list_students():
    page, page_size = pagination_args()
    search = request.args.get("search", "").strip()
    if len(search) > 100:
        raise InputError("search must be at most 100 characters.")
    course_id = request.args.get("course_id")

    where = []
    params: list = []
    if search:
        like = f"%{search}%"
        where.append("(s.student_number LIKE %s OR s.full_name LIKE %s OR s.email LIKE %s)")
        params.extend((like, like, like))
    if course_id:
        try:
            course_id_value = int(course_id)
        except ValueError as error:
            raise InputError("course_id must be a whole number.") from error
        if course_id_value < 1:
            raise InputError("course_id must be positive.")
        where.append(
            "EXISTS (SELECT 1 FROM enrollments filter_e "
            "WHERE filter_e.student_id = s.id AND filter_e.course_id = %s)"
        )
        params.append(course_id_value)
    where_sql = f"WHERE {' AND '.join(where)}" if where else ""
    offset = (page - 1) * page_size

    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                f"SELECT COUNT(*) AS total FROM students s {where_sql}",
                tuple(params),
            )
            total = cursor.fetchone()["total"]
            cursor.execute(
                f"""
                SELECT s.id, s.student_number, s.full_name, s.email, s.phone,
                       s.gender, s.date_of_birth, s.address, s.enrollment_date,
                       s.status, s.created_at,
                       GROUP_CONCAT(DISTINCT c.course_name ORDER BY c.course_name SEPARATOR ', ')
                         AS courses
                FROM students s
                LEFT JOIN enrollments e ON e.student_id = s.id
                LEFT JOIN courses c ON c.id = e.course_id
                {where_sql}
                GROUP BY s.id
                ORDER BY s.created_at DESC, s.id DESC
                LIMIT %s OFFSET %s
                """,
                tuple(params + [page_size, offset]),
            )
            items = cursor.fetchall()
    return page_result(items, total, page, page_size)


@students_bp.get("/<int:student_id>")
@login_required
def get_student(student_id: int):
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT s.id, s.student_number, s.full_name, s.email, s.phone,
                       s.gender, s.date_of_birth, s.address, s.enrollment_date,
                       s.status, s.created_at,
                       GROUP_CONCAT(DISTINCT c.course_name ORDER BY c.course_name SEPARATOR ', ')
                         AS courses
                FROM students s
                LEFT JOIN enrollments e ON e.student_id = s.id
                LEFT JOIN courses c ON c.id = e.course_id
                WHERE s.id = %s
                GROUP BY s.id
                """,
                (student_id,),
            )
            student = cursor.fetchone()
    if student is None:
        return jsonify(error="Student not found."), 404
    return jsonify(student=json_safe(student))


@students_bp.post("")
@login_required
def create_student():
    fields = _student_fields(json_payload())
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO students (
                      student_number, full_name, email, phone, gender,
                      date_of_birth, address, enrollment_date, status, created_by
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    fields + (int(current_user.get_id()),),
                )
                student_id = cursor.lastrowid
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("Student number or email is already in use.")
        raise
    return jsonify(id=student_id, status="created"), 201


@students_bp.put("/<int:student_id>")
@login_required
def update_student(student_id: int):
    fields = _student_fields(json_payload())
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE students
                    SET student_number=%s, full_name=%s, email=%s, phone=%s,
                        gender=%s, date_of_birth=%s, address=%s,
                        enrollment_date=%s, status=%s
                    WHERE id=%s
                    """,
                    fields + (student_id,),
                )
                if cursor.rowcount == 0:
                    cursor.execute("SELECT id FROM students WHERE id=%s", (student_id,))
                    if cursor.fetchone() is None:
                        return jsonify(error="Student not found."), 404
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("Student number or email is already in use.")
        raise
    return jsonify(status="updated")


@students_bp.delete("/<int:student_id>")
@login_required
def delete_student(student_id: int):
    with db_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM students WHERE id=%s", (student_id,))
            if cursor.rowcount == 0:
                return jsonify(error="Student not found."), 404
            connection.commit()
    return jsonify(status="deleted")
