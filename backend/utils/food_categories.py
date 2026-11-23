import os
import re
from typing import Any


_NON_ALPHANUMERIC = re.compile(r"[^a-z0-9]+")
_DEFAULT_RICE_CLASSES = frozenset({
    "Rice",
    "FriedRice",
    "Biryani",
    "Khichdi",
    "Poha",
    "Plain Rice",
    "Jeera Rice",
    "Brown Rice",
    "Basmati Rice",
})
FRUIT_CLASSES = frozenset({"banana", "grapes", "fruit"})


def normalize_food_class(value: Any) -> str:
    return _NON_ALPHANUMERIC.sub("", str(value or "").lower())


def configured_rice_classes() -> frozenset[str]:
    configured = os.getenv("HEALTHMATE_RICE_FOOD_CLASSES", "")
    labels = configured.split(",") if configured.strip() else _DEFAULT_RICE_CLASSES
    return frozenset(
        normalized
        for normalized in (normalize_food_class(label) for label in labels)
        if normalized
    )


def is_rice_food(*labels: Any) -> bool:
    rice_classes = configured_rice_classes()
    return any(normalize_food_class(label) in rice_classes for label in labels if label)


def is_supported_fruit(*labels: Any) -> bool:
    return any(
        normalize_food_class(label) in FRUIT_CLASSES
        for label in labels
        if label
    )
