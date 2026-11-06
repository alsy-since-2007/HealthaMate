import base64
import csv
import json
import shutil
import urllib.request
from collections import Counter
from pathlib import Path
from uuid import uuid4

from backend.models import FeedbackSample

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_ROOT = BASE_DIR / "dataset" / "feedback"
IMAGES_DIR = DATASET_ROOT / "images"
CROPS_DIR = DATASET_ROOT / "crops"
LABELS_DIR = DATASET_ROOT / "labels"


def ensure_dataset_folders() -> Path:
    for directory in (IMAGES_DIR, CROPS_DIR, LABELS_DIR):
        directory.mkdir(parents=True, exist_ok=True)
    return DATASET_ROOT


def persist_feedback_asset(asset_value, asset_kind: str = "image", record_id: str = None) -> str:
    """Persist full-size and crop image assets into the feedback dataset and return the stored path."""
    if asset_value in (None, "", False):
        return None

    ensure_dataset_folders()
    destination_root = IMAGES_DIR if asset_kind == "image" else CROPS_DIR

    if isinstance(asset_value, Path):
        source_path = asset_value
    elif isinstance(asset_value, str):
        if asset_value.startswith("data:image"):
            header, encoded = asset_value.split(",", 1) if "," in asset_value else ("", asset_value)
            mime = header.split(";", 1)[0].replace("data:", "")
            ext = "png" if "png" in mime else "jpg" if "jpg" in mime or "jpeg" in mime else "bin"
            source_path = destination_root / f"{record_id or uuid4().hex}.{ext}"
            try:
                source_path.write_bytes(base64.b64decode(encoded))
                return str(source_path)
            except Exception:
                return str(asset_value)

        if asset_value.startswith("http://") or asset_value.startswith("https://"):
            requested_name = f"{record_id or uuid4().hex}.jpg"
            target_path = destination_root / requested_name
            try:
                urllib.request.urlretrieve(asset_value, str(target_path))
                return str(target_path)
            except Exception:
                return str(asset_value)

        if Path(asset_value).exists():
            source_path = Path(asset_value)
        else:
            source_path = None
    else:
        source_path = None

    if source_path is None:
        return None

    filename = source_path.name or f"{record_id or uuid4().hex}.jpg"
    if source_path.suffix.lower() == "":
        filename = f"{Path(filename).stem}.{source_path.suffix or '.jpg'}"
    target_path = destination_root / filename
    if source_path.resolve() != target_path.resolve():
        shutil.copy2(str(source_path), str(target_path))
    return str(target_path)


def _safe_label(record) -> str:
    return str((record.final_prediction or record.final_dish or record.menu_adjusted_prediction or record.raw_yolo_prediction or record.yolo_prediction or "unknown")).strip()


def build_learning_metrics() -> dict:
    total = FeedbackSample.query.count()
    confirmed = FeedbackSample.query.filter_by(status="confirmed").count()
    corrected = FeedbackSample.query.filter_by(status="corrected").count()
    rejected = FeedbackSample.query.filter_by(status="rejected").count()

    training_rows = FeedbackSample.query.filter(FeedbackSample.status.in_(["confirmed", "corrected"])).all()
    corrected_classes = Counter()
    confusion = Counter()
    class_frequency = Counter()

    for row in training_rows:
        label = _safe_label(row)
        if not label:
            continue
        class_frequency[label] += 1
        if row.status == "corrected":
            corrected_classes[label] += 1
            if row.raw_yolo_prediction and (row.final_prediction or row.corrected_dish) and row.raw_yolo_prediction.strip().lower() != str(row.final_prediction or row.corrected_dish).strip().lower():
                confusion[f"{row.raw_yolo_prediction.strip()} -> {str(row.final_prediction or row.corrected_dish).strip()}"] += 1

    return {
        "totalSamples": total,
        "confirmedSamples": confirmed,
        "correctedSamples": corrected,
        "rejectedSamples": rejected,
        "topCorrectedClasses": [{"class": k, "count": v} for k, v in corrected_classes.most_common(10)],
        "mostConfusedClasses": [{"pair": k, "count": v} for k, v in confusion.most_common(10)],
        "classFrequency": [{"class": k, "count": v} for k, v in class_frequency.most_common(20)],
    }


def export_feedback_dataset(export_format: str = "csv") -> dict:
    ensure_dataset_folders()
    training_rows = FeedbackSample.query.filter(FeedbackSample.status.in_(["confirmed", "corrected"])).all()

    exports = []
    for row in training_rows:
        corrected_label = row.final_prediction or row.final_dish or row.corrected_dish or row.menu_adjusted_prediction or row.raw_yolo_prediction or row.yolo_prediction
        label = corrected_label.strip() if corrected_label else "unknown"
        exports.append({
            "image": row.image,
            "crop_image": row.cropped_food_image_path or row.image,
            "label": label,
            "corrected_label": corrected_label,
            "confidence": float(row.confidence_score or row.confidence or 0.0),
            "timestamp": row.timestamp.isoformat() if row.timestamp else None,
            "meal_type": row.meal_type,
            "day": row.day or row.menu_day,
            "month": row.month,
            "year": row.year,
            "model_version": row.model_version,
        })

    csv_path = DATASET_ROOT / "export.csv"
    json_path = DATASET_ROOT / "export.json"
    yolo_dir = DATASET_ROOT / "labels"

    with csv_path.open("w", newline="", encoding="utf-8") as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=["image", "crop_image", "label", "corrected_label", "confidence", "timestamp", "meal_type", "day", "month", "year", "model_version"])
        writer.writeheader()
        writer.writerows(exports)

    with json_path.open("w", encoding="utf-8") as jsonfile:
        json.dump({"success": True, "items": exports}, jsonfile, indent=2)

    class_names = sorted({item["label"] for item in exports})
    class_map = {name: idx for idx, name in enumerate(class_names)}

    for record in exports:
        image_name = Path(record["image"]).name if record["image"] else "sample.jpg"
        label_file = yolo_dir / f"{Path(image_name).stem}.txt"
        label_text = f"{class_map.get(record['label'], 0)} 0.5 0.5 1.0 1.0\n"
        label_file.write_text(label_text, encoding="utf-8")

    manifest = {
        "format": export_format,
        "datasetRoot": str(DATASET_ROOT),
        "imagesDir": str(IMAGES_DIR),
        "cropsDir": str(CROPS_DIR),
        "labelsDir": str(LABELS_DIR),
        "totalRows": len(exports),
        "items": exports,
        "classMap": class_map,
    }
    return manifest
