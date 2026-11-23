import math
from typing import Optional


def safe_float(value) -> Optional[float]:
    if value is None:
        return None
    try:
        numeric_value = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return numeric_value if math.isfinite(numeric_value) else None


def safe_round(value, digits: int = 2) -> Optional[float]:
    try:
        if value is None:
            return None
        numeric_value = float(value)
        if not math.isfinite(numeric_value):
            return None
        return round(numeric_value, digits)
    except Exception:
        return None


def safe_scaled_round(value, multiplier, digits: int = 2) -> Optional[float]:
    numeric_value = safe_float(value)
    numeric_multiplier = safe_float(multiplier)
    if numeric_value is None or numeric_multiplier is None:
        return None
    return safe_round(numeric_value * numeric_multiplier, digits)
