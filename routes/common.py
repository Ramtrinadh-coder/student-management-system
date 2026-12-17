from datetime import date, datetime
from decimal import Decimal
from typing import Any

from flask import jsonify


def json_safe(value: Any) -> Any:
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, dict):
        return {key: json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(item) for item in value]
    return value


def conflict(message: str, status: int = 409):
    return jsonify(error=message), status


def page_result(items: list[dict[str, Any]], total: int, page: int, page_size: int):
    return jsonify(
        items=json_safe(items),
        total=total,
        page=page,
        page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )
