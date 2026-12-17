import re
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any

from flask import request


class InputError(ValueError):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def json_payload() -> dict[str, Any]:
    if not request.is_json:
        raise InputError("Content-Type must be application/json.", 415)
    payload = request.get_json()
    if not isinstance(payload, dict):
        raise InputError("A JSON object is required.")
    return payload


def required_text(
    payload: dict[str, Any],
    field: str,
    *,
    maximum: int,
    minimum: int = 1,
) -> str:
    value = payload.get(field)
    if not isinstance(value, str):
        raise InputError(f"{field.replace('_', ' ').capitalize()} is required.")
    value = value.strip()
    if not minimum <= len(value) <= maximum:
        raise InputError(
            f"{field.replace('_', ' ').capitalize()} must be between "
            f"{minimum} and {maximum} characters."
        )
    return value


def optional_text(
    payload: dict[str, Any],
    field: str,
    *,
    maximum: int,
) -> str | None:
    value = payload.get(field)
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be text.")
    value = value.strip()
    if len(value) > maximum:
        raise InputError(
            f"{field.replace('_', ' ').capitalize()} must be at most {maximum} characters."
        )
    return value or None


def valid_email(value: str) -> str:
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value) or len(value) > 254:
        raise InputError("Enter a valid email address.")
    return value.lower()


def date_value(
    payload: dict[str, Any],
    field: str,
    *,
    required: bool = True,
) -> date | None:
    value = payload.get(field)
    if value is None or value == "":
        if required:
            raise InputError(f"{field.replace('_', ' ').capitalize()} is required.")
        return None
    if not isinstance(value, str):
        raise InputError(f"{field.replace('_', ' ').capitalize()} must use YYYY-MM-DD.")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise InputError(f"{field.replace('_', ' ').capitalize()} must use YYYY-MM-DD.")
    try:
        parsed = date.fromisoformat(value)
    except ValueError as error:
        raise InputError(f"{field.replace('_', ' ').capitalize()} must use YYYY-MM-DD.") from error
    return parsed


def integer_value(
    value: Any,
    field: str,
    *,
    minimum: int = 1,
    maximum: int | None = None,
) -> int:
    if isinstance(value, bool):
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be a whole number.")
    try:
        parsed = int(value)
    except (TypeError, ValueError) as error:
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be a whole number.") from error
    if str(parsed) != str(value).strip() and not isinstance(value, int):
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be a whole number.")
    if parsed < minimum or (maximum is not None and parsed > maximum):
        if maximum is None:
            raise InputError(f"{field.replace('_', ' ').capitalize()} must be at least {minimum}.")
        raise InputError(
            f"{field.replace('_', ' ').capitalize()} must be between {minimum} and {maximum}."
        )
    return parsed


def decimal_value(
    value: Any,
    field: str,
    *,
    minimum: Decimal = Decimal("0"),
    maximum: Decimal | None = None,
) -> Decimal:
    try:
        parsed = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError) as error:
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be a number.") from error
    if not parsed.is_finite() or parsed < minimum or (maximum is not None and parsed > maximum):
        if maximum is None:
            raise InputError(f"{field.replace('_', ' ').capitalize()} must be at least {minimum}.")
        raise InputError(
            f"{field.replace('_', ' ').capitalize()} must be between {minimum} and {maximum}."
        )
    if parsed.as_tuple().exponent < -2:
        raise InputError(f"{field.replace('_', ' ').capitalize()} supports at most two decimals.")
    return parsed


def enum_value(value: Any, field: str, choices: tuple[str, ...]) -> str:
    if not isinstance(value, str) or value not in choices:
        options = ", ".join(choices)
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be one of: {options}.")
    return value


def boolean_value(value: Any, field: str) -> bool:
    if not isinstance(value, bool):
        raise InputError(f"{field.replace('_', ' ').capitalize()} must be true or false.")
    return value


def pagination_args() -> tuple[int, int]:
    try:
        page = int(request.args.get("page", "1"))
        page_size = int(request.args.get("page_size", "20"))
    except ValueError as error:
        raise InputError("page and page_size must be whole numbers.") from error
    if page < 1:
        raise InputError("page must be at least 1.")
    if not 1 <= page_size <= 100:
        raise InputError("page_size must be between 1 and 100.")
    return page, page_size
