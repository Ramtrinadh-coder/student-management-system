from decimal import Decimal

import mysql.connector
from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from database import db_connection
from routes.common import conflict, json_safe, page_result
from routes.grades import grade_for_percentage
from routes.validation import (
    decimal_value,
    integer_value,
    json_payload,
    pagination_args,
    required_text,
)


academics_bp = Blueprint("academics", __name__, url_prefix="/api/academic-records")


def _assessment_fields(payload: dict):
    enrollment_id = integer_value(payload.get("enrollment_id"), "enrollment_id")
    assessment_name = required_text(payload, "assessment_name", maximum=100)
    maximum_marks = decimal_value(
        payload.get("maximum_marks"),
        "maximum_marks",
        minimum=Decimal("1"),
        maximum=Decimal("99999.99"),
    )
    marks_obtained = decimal_value(
        payload.get("marks_obtained"),
        "marks_obtained",
        maximum=maximum_marks,
    )
    return enrollment_id, assessment_name, marks_obtained, maximum_marks


@academics_bp.get("")
@login_required
def list_records():
    page, page_size = pagination_args()
    filters = []
    params: list = []
    enrollment_id = request.args.get("enrollment_id")
    if enrollment_id:
        filters.append("ar.enrollment_id=%s")
        params.append(integer_value(enrollment_id, "enrollment_id"))
    student_id = request.args.get("student_id")
    if student_id:
        filters.append("e.student_id=%s")
        params.append(integer_value(student_id, "student_id"))
    where = f"WHERE {' AND '.join(filters)}" if filters else ""
    offset = (page - 1) * page_size

    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                f"""
                SELECT COUNT(*) AS total
                FROM academic_records ar
                JOIN enrollments e ON e.id=ar.enrollment_id
                {where}
                """,
                tuple(params),
            )
            total = cursor.fetchone()["total"]
            cursor.execute(
                f"""
                SELECT ar.id, ar.enrollment_id, ar.assessment_name, ar.marks_obtained,
                       ar.maximum_marks, ar.created_at,
                       e.student_id, e.course_id, s.student_number, s.full_name AS student_name,
                       c.course_code, c.course_name
                FROM academic_records ar
                JOIN enrollments e ON e.id=ar.enrollment_id
                JOIN students s ON s.id=e.student_id
                JOIN courses c ON c.id=e.course_id
                {where}
                ORDER BY ar.created_at DESC, ar.id DESC
                LIMIT %s OFFSET %s
                """,
                tuple(params + [page_size, offset]),
            )
            items = cursor.fetchall()
    return page_result(items, total, page, page_size)


@academics_bp.get("/performance")
@login_required
def performance():
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                """
                SELECT e.id AS enrollment_id, s.id AS student_id, s.student_number,
                       s.full_name AS student_name, c.id AS course_id, c.course_code,
                       c.course_name, COUNT(ar.id) AS assessment_count,
                       COALESCE(SUM(ar.marks_obtained), 0) AS total_marks,
                       COALESCE(SUM(ar.maximum_marks), 0) AS maximum_marks,
                       CASE WHEN COALESCE(SUM(ar.maximum_marks), 0) = 0 THEN NULL
                            ELSE ROUND(100 * SUM(ar.marks_obtained) /
                                       SUM(ar.maximum_marks), 2)
                       END AS percentage
                FROM enrollments e
                JOIN students s ON s.id=e.student_id
                JOIN courses c ON c.id=e.course_id
                LEFT JOIN academic_records ar ON ar.enrollment_id=e.id
                GROUP BY e.id, s.id, s.student_number, s.full_name,
                         c.id, c.course_code, c.course_name
                ORDER BY s.full_name, c.course_name
                """
            )
            rows = cursor.fetchall()
    results = []
    for row in rows:
        row["grade"] = grade_for_percentage(row["percentage"])
        results.append(json_safe(row))
    return jsonify(items=results)


@academics_bp.get("/<int:record_id>")
@login_required
def get_record(record_id: int):
    with db_connection() as connection:
        with connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                "SELECT * FROM academic_records WHERE id=%s",
                (record_id,),
            )
            record = cursor.fetchone()
    if record is None:
        return jsonify(error="Academic record not found."), 404
    return jsonify(record=json_safe(record))


@academics_bp.post("")
@login_required
def create_record():
    enrollment_id, assessment_name, marks_obtained, maximum_marks = _assessment_fields(
        json_payload()
    )
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO academic_records (
                      enrollment_id, assessment_name, marks_obtained,
                      maximum_marks, recorded_by
                    ) VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        enrollment_id,
                        assessment_name,
                        marks_obtained,
                        maximum_marks,
                        int(current_user.get_id()),
                    ),
                )
                record_id = cursor.lastrowid
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("An assessment with this name already exists for the enrollment.")
        if error.errno == 1452:
            return jsonify(error="Enrollment not found."), 404
        raise
    return jsonify(id=record_id, status="created"), 201


@academics_bp.put("/<int:record_id>")
@login_required
def update_record(record_id: int):
    payload = json_payload()
    assessment_name = required_text(payload, "assessment_name", maximum=100)
    maximum_marks = decimal_value(
        payload.get("maximum_marks"),
        "maximum_marks",
        minimum=Decimal("1"),
        maximum=Decimal("99999.99"),
    )
    marks_obtained = decimal_value(
        payload.get("marks_obtained"),
        "marks_obtained",
        maximum=maximum_marks,
    )
    try:
        with db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE academic_records
                    SET assessment_name=%s, marks_obtained=%s, maximum_marks=%s
                    WHERE id=%s
                    """,
                    (assessment_name, marks_obtained, maximum_marks, record_id),
                )
                if cursor.rowcount == 0:
                    cursor.execute("SELECT id FROM academic_records WHERE id=%s", (record_id,))
                    if cursor.fetchone() is None:
                        return jsonify(error="Academic record not found."), 404
                connection.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            return conflict("An assessment with this name already exists for the enrollment.")
        raise
    return jsonify(status="updated")


@academics_bp.delete("/<int:record_id>")
@login_required
def delete_record(record_id: int):
    with db_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM academic_records WHERE id=%s", (record_id,))
            if cursor.rowcount == 0:
                return jsonify(error="Academic record not found."), 404
            connection.commit()
    return jsonify(status="deleted")
