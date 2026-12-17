import unittest
from datetime import date
from decimal import Decimal

from routes.grades import grade_for_percentage
from routes.validation import InputError, date_value, decimal_value, valid_email


class ValidationTests(unittest.TestCase):
    def test_email_is_normalized_and_rejects_malformed_values(self):
        self.assertEqual(valid_email("ADMIN@example.com"), "admin@example.com")
        with self.assertRaises(InputError):
            valid_email("not-an-email")

    def test_dates_require_iso_format(self):
        self.assertEqual(
            date_value({"enrollment_date": "2026-01-03"}, "enrollment_date"),
            date(2026, 1, 3),
        )
        with self.assertRaises(InputError):
            date_value({"enrollment_date": "20260103"}, "enrollment_date")

    def test_marks_are_bounded_and_limited_to_two_decimal_places(self):
        self.assertEqual(decimal_value("79.50", "marks", maximum=Decimal("100")), Decimal("79.50"))
        with self.assertRaises(InputError):
            decimal_value("100.01", "marks", maximum=Decimal("100"))
        with self.assertRaises(InputError):
            decimal_value("1.234", "marks", maximum=Decimal("100"))

    def test_grade_thresholds(self):
        self.assertIsNone(grade_for_percentage(None))
        self.assertEqual(grade_for_percentage(90), "A")
        self.assertEqual(grade_for_percentage(89.99), "B")
        self.assertEqual(grade_for_percentage(79.99), "C")
        self.assertEqual(grade_for_percentage(69.99), "D")
        self.assertEqual(grade_for_percentage(59.99), "F")


if __name__ == "__main__":
    unittest.main()
