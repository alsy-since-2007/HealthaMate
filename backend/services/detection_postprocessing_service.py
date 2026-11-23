from typing import Any, Dict, Iterable, List, Optional, Tuple

from utils.food_categories import is_supported_fruit, normalize_food_class
from utils.numeric import safe_float, safe_round


_NUTRIENT_FIELDS = ("calories", "protein", "carbs", "fat", "fiber")
_GEOMETRY_FIELDS = ("estimatedWeight", "estimatedVolume", "areaCm2")


def _box_coordinates(detection: Dict[str, Any]) -> Optional[Tuple[float, float, float, float]]:
    coordinates = detection.get("coordinates") or detection.get("boundingBox")
    if not isinstance(coordinates, dict):
        return None

    x1, y1 = safe_float(coordinates.get("x1")), safe_float(coordinates.get("y1"))
    x2, y2 = safe_float(coordinates.get("x2")), safe_float(coordinates.get("y2"))
    if None not in (x1, y1, x2, y2):
        return x1, y1, x2, y2

    x = safe_float(coordinates.get("x"))
    y = safe_float(coordinates.get("y"))
    width = safe_float(coordinates.get("width"))
    height = safe_float(coordinates.get("height"))
    if None in (x, y, width, height):
        return None
    return x, y, x + width, y + height


def _intersection_over_union(
    first: Tuple[float, float, float, float],
    second: Tuple[float, float, float, float],
) -> float:
    left = max(first[0], second[0])
    top = max(first[1], second[1])
    right = min(first[2], second[2])
    bottom = min(first[3], second[3])
    intersection = max(0.0, right - left) * max(0.0, bottom - top)
    first_area = max(0.0, first[2] - first[0]) * max(0.0, first[3] - first[1])
    second_area = max(0.0, second[2] - second[0]) * max(0.0, second[3] - second[1])
    union = first_area + second_area - intersection
    return intersection / union if union > 0 else 0.0


def filter_duplicate_fruit_detections(
    detections: Iterable[Dict[str, Any]],
    iou_threshold: float = 0.9,
) -> List[Dict[str, Any]]:
    """Drop only near-identical same-class fruit boxes; preserve separate adjacent items."""
    detection_list = list(detections)
    indexed = list(enumerate(detection_list))
    indexed.sort(
        key=lambda pair: safe_float(pair[1].get("confidence")) or 0.0,
        reverse=True,
    )
    kept_indexes = set()
    kept_by_class: Dict[str, List[Tuple[float, float, float, float]]] = {}

    for index, detection in indexed:
        labels = (
            detection.get("foodClass"),
            detection.get("detectedClass"),
            detection.get("genericClass"),
        )
        if not is_supported_fruit(*labels):
            kept_indexes.add(index)
            continue
        normalized_labels = [normalize_food_class(label) for label in labels]
        class_key = next(
            (label for label in normalized_labels if label and label != "fruit"),
            "fruit",
        )
        box = _box_coordinates(detection)
        existing_boxes = kept_by_class.setdefault(class_key, [])
        overlaps_existing = box is not None and any(
            _intersection_over_union(box, previous) >= iou_threshold
            for other_class, boxes in kept_by_class.items()
            if other_class == class_key or other_class == "fruit" or class_key == "fruit"
            for previous in boxes
        )
        if overlaps_existing:
            continue

        kept_indexes.add(index)
        if box is not None:
            existing_boxes.append(box)

    return [
        detection for index, detection in enumerate(detection_list)
        if index in kept_indexes
    ]


def _sum_if_complete(items: List[Dict[str, Any]], field: str) -> Optional[float]:
    values = [safe_float(item.get(field)) for item in items]
    if not values or any(value is None for value in values):
        return None
    return sum(value for value in values if value is not None)


def _mean_available(items: List[Dict[str, Any]], field: str) -> Optional[float]:
    values = [safe_float(item.get(field)) for item in items]
    available = [value for value in values if value is not None]
    return sum(available) / len(available) if available else None


def _combine_nutrition(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    nutrition_items = [item.get("calculatedNutrition") for item in items]
    nutrition_available = all(
        isinstance(nutrition, dict)
        and nutrition.get("nutritionAvailable") is not False
        and all(safe_float(nutrition.get(field)) is not None for field in _NUTRIENT_FIELDS)
        for nutrition in nutrition_items
    )
    combined: Dict[str, Any] = {
        field: (
            safe_round(sum(safe_float(item[field]) for item in nutrition_items), 1 if field != "calories" else 0)
            if nutrition_available
            else None
        )
        for field in _NUTRIENT_FIELDS
    }
    combined.update({
        "foodName": items[0].get("mappedDish") or items[0].get("foodName"),
        "weightGrams": _sum_if_complete(items, "estimatedWeight"),
        "nutritionAvailable": nutrition_available,
        "nutritionSource": (
            "estimated"
            if any(item.get("isEstimated") or item.get("nutritionSource") == "estimated" for item in nutrition_items if isinstance(item, dict))
            else items[0].get("nutritionSource", "unavailable")
        ),
        "isEstimated": any(item.get("isEstimated", False) for item in nutrition_items if isinstance(item, dict)),
    })
    return combined


def aggregate_fruit_predictions(
    predictions: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Group supported model fruit classes while retaining their per-box measurements."""
    groups: Dict[str, List[Dict[str, Any]]] = {}
    ordered: List[Tuple[str, Any]] = []

    for prediction in predictions:
        labels = (
            prediction.get("foodClass"),
            prediction.get("detectedClass"),
            prediction.get("genericClass"),
        )
        if not is_supported_fruit(*labels):
            ordered.append(("item", prediction))
            continue
        normalized_labels = [normalize_food_class(label) for label in labels]
        key = next(
            (label for label in normalized_labels if label and label != "fruit"),
            "fruit",
        )
        if key not in groups:
            groups[key] = []
            ordered.append(("fruit", key))
        groups[key].append(prediction)

    aggregated: List[Dict[str, Any]] = []
    for kind, value in ordered:
        if kind == "item":
            aggregated.append(value)
            continue

        items = groups[value]
        if len(items) == 1:
            item = dict(items[0])
            item["quantity"] = 1
            item["individualDetections"] = [{
                "boxId": item.get("boxId"),
                "coordinates": item.get("coordinates"),
                "estimatedWeight": item.get("estimatedWeight"),
                "estimatedVolume": item.get("estimatedVolume"),
                "calculatedNutrition": item.get("calculatedNutrition"),
            }]
            aggregated.append(item)
            continue

        first = dict(items[0])
        if value == "fruit":
            class_label = next(
                (
                    str(label)
                    for label in (
                        first.get("foodClass"),
                        first.get("detectedClass"),
                        first.get("genericClass"),
                    )
                    if normalize_food_class(label) not in ("", "fruit")
                ),
                "Fruit",
            )
            first["foodClass"] = class_label
            first["detectedClass"] = first["foodClass"]
        quantity = len(items)
        nutrition = _combine_nutrition(items)
        first.update({
            "quantity": quantity,
            "pieceCount": quantity,
            "detectedCount": quantity,
            "isPieceBased": True,
            "estimatedWeight": _sum_if_complete(items, "estimatedWeight"),
            "estimatedVolume": _sum_if_complete(items, "estimatedVolume"),
            "areaCm2": _sum_if_complete(items, "areaCm2"),
            "confidence": _mean_available(items, "confidence"),
            "confidencePercentage": safe_round(_mean_available(items, "confidencePercentage"), 0),
            "detectorConfidence": _mean_available(items, "detectorConfidence"),
            "portionConfidence": _mean_available(items, "portionConfidence"),
            "depthConfidence": _mean_available(items, "depthConfidence"),
            "calculatedNutrition": nutrition,
            "calories": nutrition["calories"],
            "protein": nutrition["protein"],
            "carbs": nutrition["carbs"],
            "fat": nutrition["fat"],
            "fiber": nutrition["fiber"],
            "nutritionAvailable": nutrition["nutritionAvailable"],
            "nutritionSource": nutrition["nutritionSource"],
            "estimatedValuesUsed": nutrition["isEstimated"],
            "individualDetections": [
                {
                    "boxId": item.get("boxId"),
                    "coordinates": item.get("coordinates"),
                    "estimatedWeight": item.get("estimatedWeight"),
                    "estimatedVolume": item.get("estimatedVolume"),
                    "calculatedNutrition": item.get("calculatedNutrition"),
                }
                for item in items
            ],
            "reviewStatus": (
                "pending"
                if any(item.get("reviewStatus") == "pending" for item in items)
                else "confirmed"
                if all(item.get("reviewStatus") == "confirmed" for item in items)
                else first.get("reviewStatus")
            ),
            "userConfirmed": all(item.get("userConfirmed", False) for item in items),
        })
        aggregated.append(first)

    return aggregated
