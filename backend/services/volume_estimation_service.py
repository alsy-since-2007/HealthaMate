import re
from typing import Any, Dict, List, Optional

import numpy as np

from utils.numeric import safe_float, safe_round


DEFAULT_FOOD_DENSITIES = [
    {"key": "rice", "label": "Rice", "densityGPerCm3": 0.85},
    {"key": "dal", "label": "Dal", "densityGPerCm3": 1.05},
    {"key": "sabji", "label": "Sabji", "densityGPerCm3": 0.90},
    {"key": "salad", "label": "Salad", "densityGPerCm3": 0.45},
    {"key": "roti", "label": "Roti", "densityGPerCm3": 0.75},
    {"key": "paneer", "label": "Paneer Dish", "densityGPerCm3": 1.02},
    {"key": "chicken", "label": "Chicken Dish", "densityGPerCm3": 1.08},
    {"key": "biryani", "label": "Biryani", "densityGPerCm3": 0.82},
    {"key": "curd", "label": "Curd", "densityGPerCm3": 1.03},
    {"key": "chutney", "label": "Chutney", "densityGPerCm3": 0.95},
    {"key": "default", "label": "Other Food", "densityGPerCm3": 1.0},
]


class VolumeEstimationService:
    """Convert calibrated food area and estimated depth into volume and mass."""

    @staticmethod
    def _normalize_key(value: Any) -> str:
        return re.sub(r"[^a-z0-9]+", " ", str(value or "").lower()).strip()

    @classmethod
    def _density_for(
        cls,
        food_name: str,
        category: str,
        density_table: Optional[List[Dict[str, Any]]],
    ) -> float:
        table = density_table or DEFAULT_FOOD_DENSITIES
        by_key = {
            cls._normalize_key(row.get("key")): safe_float(
                row.get("densityGPerCm3", row.get("density_g_per_cm3", 1.0))
            )
            for row in table
        }
        by_key = {key: value for key, value in by_key.items() if value is not None}
        name = cls._normalize_key(food_name)
        category_key = cls._normalize_key(category)
        match_order = (
            ("biryani", ("biryani",)),
            ("rice", ("rice", "pulao")),
            ("dal", ("dal", "lentil", "sambar", "sambhar")),
            ("salad", ("salad",)),
            ("roti", ("roti", "chapati", "paratha", "phulka", "naan", "bread")),
            ("paneer", ("paneer",)),
            ("chicken", ("chicken", "mutton", "fish", "meat")),
            ("curd", ("curd", "dahi", "raita", "chaach", "yogurt")),
            ("chutney", ("chutney",)),
            ("sabji", ("sabji", "sabji", "vegetable", "curry", "bhaji")),
        )
        for key, terms in match_order:
            if any(term in name or term in category_key for term in terms):
                if key in by_key:
                    return by_key[key]
        for key, density in by_key.items():
            if key and key != "other food" and key in name:
                return density
        return by_key.get("default", 1.0)

    @classmethod
    def estimate_volumes_and_weights(
        cls,
        segmented_items: List[Dict[str, Any]],
        depth_items: List[Dict[str, Any]],
        user_counts: Optional[Dict[str, int]] = None,
        food_metadata: Optional[Dict[str, Dict[str, Any]]] = None,
        density_table: Optional[List[Dict[str, Any]]] = None,
        fallback_fill_ratio: float = 0.25,
        tray_depth_cm: float = 3.2,
    ) -> List[Dict[str, Any]]:
        user_counts = user_counts or {}
        food_metadata = food_metadata or {}
        depth_by_box = {item.get("boxId"): item for item in depth_items}
        results = []

        for segment in segmented_items:
            box_id = segment.get("boxId")
            depth_info = depth_by_box.get(box_id, {})
            metadata = food_metadata.get(box_id, {})
            food_class = segment.get("foodClass") or depth_info.get("foodClass") or ""
            food_item = metadata.get("foodItem")
            food_name = (
                metadata.get("mappedDish")
                or getattr(food_item, "name", None)
                or food_class
            )
            category = metadata.get("dishCategory") or segment.get("category") or ""
            area_value = depth_info.get("areaCm2")
            if area_value is None:
                area_value = segment.get("areaCm2", 0.0)
            area_cm2 = safe_float(area_value)
            if area_cm2 is not None:
                area_cm2 = max(0.0, area_cm2)
            model_depth_cm = safe_float(depth_info.get("averageDepthCm"))
            depth_confidence = safe_float(depth_info.get("depthConfidence")) or 0.0
            used_fallback = (
                model_depth_cm is None
                or not depth_info.get("modelAvailable", model_depth_cm is not None)
                or depth_confidence <= 0.05
            )
            if used_fallback:
                calibrated_depth = safe_float(tray_depth_cm)
                fill_ratio = safe_float(fallback_fill_ratio)
                depth_cm = (
                    max(0.0, calibrated_depth * fill_ratio)
                    if calibrated_depth is not None and fill_ratio is not None
                    else None
                )
            else:
                depth_cm = max(0.0, model_depth_cm)
            volume_cm3 = (
                area_cm2 * depth_cm
                if area_cm2 is not None and depth_cm is not None
                else None
            )
            density = safe_float(cls._density_for(food_name, category, density_table))
            weight_g = (
                volume_cm3 * density
                if volume_cm3 is not None and density is not None
                else None
            )
            detector_confidence = safe_float(depth_info.get("detectorConfidence"))
            if detector_confidence is None:
                detector_confidence = safe_float(metadata.get("detectorConfidence"))
            detector_confidence = detector_confidence or 0.0
            pixel_area = safe_float(depth_info.get("foodAreaPixels")) or 0.0
            pixel_coverage = safe_float(depth_info.get("pixelCoverage")) or 0.0
            coverage_quality = (
                min(1.0, np.sqrt(pixel_coverage / 0.1))
                * min(1.0, np.sqrt(pixel_area / 10000.0))
                if pixel_area > 0 else 0.0
            )
            portion_confidence = (
                0.45 * detector_confidence
                + 0.40 * depth_confidence
                + 0.15 * coverage_quality
            )
            results.append({
                "boxId": box_id,
                "foodClass": food_class,
                "areaCm2": safe_round(area_cm2, 2),
                "depthMm": safe_round(depth_cm * 10 if depth_cm is not None else None, 2),
                "averageDepthCm": safe_round(depth_cm, 3),
                "maxDepthCm": safe_round(depth_info.get("maxDepthCm"), 3),
                "foodAreaPixels": int(pixel_area),
                "pixelCoverage": pixel_coverage,
                "volumeCm3": safe_round(volume_cm3, 2),
                "densityGperCm3": safe_round(density, 3),
                "estimatedWeight": safe_round(weight_g, 1),
                "detectorConfidence": safe_round(detector_confidence, 4),
                "depthConfidence": safe_round(depth_confidence, 4),
                "portionConfidence": safe_round(
                    float(np.clip(portion_confidence, 0.0, 1.0)), 4
                ),
                "confidence": safe_round(float(np.clip(portion_confidence, 0.0, 1.0)), 4),
                "confidencePercentage": safe_round(
                    float(np.clip(portion_confidence, 0.0, 1.0)) * 100, 0
                ),
                "isCountBased": False,
                "estimationMethod": (
                    "AREA_ONLY_FALLBACK" if used_fallback else "DEPTH_ANYTHING_V2_VOLUME"
                ),
                "fallbackNotice": (
                    (
                        "Depth model unavailable. Using fallback portion estimation."
                        if not depth_info.get("modelAvailable", False)
                        else "Depth estimate unreliable. Using fallback portion estimation."
                    )
                    if used_fallback else None
                ),
                "fallbackReason": (
                    depth_info.get("depthWarning")
                    or (
                        "Depth model unavailable."
                        if used_fallback and not depth_info.get("modelAvailable", False)
                        else "Depth confidence is too low."
                        if used_fallback else None
                    )
                ),
            })
        return results
