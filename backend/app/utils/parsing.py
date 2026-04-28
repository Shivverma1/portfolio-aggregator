"""Defensive parsers for the messy mix of types in the source files
(numbers as strings, dates in 4 different formats, etc.)."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any, Optional


def parse_float(value: Any, default: float = 0.0) -> float:
    if value is None or value == "":
        return default
    if isinstance(value, (int, float)):
        return float(value)
    try:
        return float(str(value).replace(",", "").strip())
    except (ValueError, TypeError):
        return default


def parse_optional_float(value: Any) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        return float(str(value).replace(",", "").strip())
    except (ValueError, TypeError):
        return None


def parse_int(value: Any, default: int = 0) -> int:
    if value is None or value == "":
        return default
    try:
        return int(float(str(value).strip()))
    except (ValueError, TypeError):
        return default


_MFC_DATE_FMTS = ("%d-%b-%Y", "%d-%B-%Y")


def parse_mfc_date(value: Any) -> Optional[date]:
    """MF Central uses '18-DEC-2025' style dates."""
    if not value:
        return None
    if isinstance(value, date):
        return value
    s = str(value).strip().upper()
    for fmt in _MFC_DATE_FMTS:
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def parse_epoch_ms(value: Any) -> Optional[datetime]:
    """AA uses millisecond unix timestamps."""
    if value is None or value == "":
        return None
    try:
        return datetime.fromtimestamp(int(value) / 1000, tz=timezone.utc)
    except (ValueError, TypeError, OSError):
        return None


def parse_epoch_ms_to_date(value: Any) -> Optional[date]:
    dt = parse_epoch_ms(value)
    return dt.date() if dt else None


def parse_iso_datetime(value: Any) -> Optional[datetime]:
    """Order.json uses ISO 8601: '2026-04-05T21:10:00Z'."""
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    s = str(value).strip().replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(s)
    except ValueError:
        return None


def first_non_empty(*values: Any) -> Any:
    for v in values:
        if v not in (None, "", "null"):
            return v
    return None
