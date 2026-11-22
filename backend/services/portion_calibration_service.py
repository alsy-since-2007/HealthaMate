from typing import Any, Dict

from flask import current_app

from models import db, FoodDensity, TrayCalibration
from services.volume_estimation_service import DEFAULT_FOOD_DENSITIES


def get_portion_settings() -> Dict[str, Any]:
    calibration = TrayCalibration.query.filter_by(id="default").first()
    if calibration:
        dimensions = {
            "trayLengthCm": calibration.tray_length_cm,
            "trayWidthCm": calibration.tray_width_cm,
            "trayDepthCm": calibration.tray_depth_cm,
            "fallbackFillRatio": calibration.fallback_fill_ratio,
        }
    else:
        dimensions = {
            "trayLengthCm": current_app.config.get("TRAY_LENGTH_CM", 35.0),
            "trayWidthCm": current_app.config.get("TRAY_WIDTH_CM", 25.0),
            "trayDepthCm": current_app.config.get("TRAY_DEPTH_CM", 3.2),
            "fallbackFillRatio": current_app.config.get(
                "TRAY_FALLBACK_FILL_RATIO", 0.25
            ),
        }

    custom_rows = FoodDensity.query.order_by(FoodDensity.label.asc()).all()
    custom_by_key = {row.food_key: row for row in custom_rows}
    missing_defaults = [
        item for item in DEFAULT_FOOD_DENSITIES if item["key"] not in custom_by_key
    ]
    if missing_defaults:
        db.session.add_all([
            FoodDensity(
                food_key=item["key"],
                label=item["label"],
                density_g_per_cm3=item["densityGPerCm3"],
            )
            for item in missing_defaults
        ])
        db.session.commit()
        custom_rows = FoodDensity.query.order_by(FoodDensity.label.asc()).all()
        custom_by_key = {row.food_key: row for row in custom_rows}
    densities = []
    for default in DEFAULT_FOOD_DENSITIES:
        saved = custom_by_key.get(default["key"])
        densities.append({
            "key": default["key"],
            "label": saved.label if saved else default["label"],
            "densityGPerCm3": (
                saved.density_g_per_cm3 if saved else default["densityGPerCm3"]
            ),
        })
    for row in custom_rows:
        if row.food_key not in {item["key"] for item in DEFAULT_FOOD_DENSITIES}:
            densities.append({
                "key": row.food_key,
                "label": row.label,
                "densityGPerCm3": row.density_g_per_cm3,
            })
    return {**dimensions, "densities": densities}


def save_portion_settings(payload: Dict[str, Any]) -> Dict[str, Any]:
    setting_fields = {
        "trayLengthCm": (5.0, 100.0, "tray_length_cm"),
        "trayWidthCm": (5.0, 100.0, "tray_width_cm"),
        "trayDepthCm": (0.5, 15.0, "tray_depth_cm"),
        "fallbackFillRatio": (0.01, 1.0, "fallback_fill_ratio"),
    }
    current = get_portion_settings()
    values = {}
    for key, (minimum, maximum, _) in setting_fields.items():
        raw = payload.get(key, current[key])
        try:
            value = float(raw)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{key} must be a number.") from exc
        if not minimum <= value <= maximum:
            raise ValueError(f"{key} must be between {minimum} and {maximum}.")
        values[key] = value

    calibration = TrayCalibration.query.filter_by(id="default").first()
    if calibration is None:
        calibration = TrayCalibration(id="default")
        db.session.add(calibration)
    for key, (_, _, attribute) in setting_fields.items():
        setattr(calibration, attribute, values[key])

    density_rows = payload.get("densities", [])
    if not isinstance(density_rows, list):
        raise ValueError("densities must be a list.")
    for item in density_rows:
        if not isinstance(item, dict):
            raise ValueError("Each density entry must be an object.")
        key = str(item.get("key") or "").strip().lower()
        label = str(item.get("label") or "").strip()
        try:
            density = float(item.get("densityGPerCm3"))
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Density for '{label or key}' must be a number.") from exc
        if not key or len(key) > 80 or not label or len(label) > 100:
            raise ValueError("Density entries require a key (max 80) and label (max 100).")
        if not 0.1 <= density <= 2.5:
            raise ValueError(f"Density for '{label}' must be between 0.1 and 2.5 g/cm3.")

        row = FoodDensity.query.filter_by(food_key=key).first()
        if row is None:
            row = FoodDensity(food_key=key, label=label, density_g_per_cm3=density)
            db.session.add(row)
        else:
            row.label = label
            row.density_g_per_cm3 = density

    db.session.commit()
    return get_portion_settings()
