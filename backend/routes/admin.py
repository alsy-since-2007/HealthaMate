import csv
import io
import json
from datetime import datetime

from flask import Blueprint, request, jsonify, Response

from backend.models import db, FeedbackSample
from backend.services.feedback_dataset_service import (
    build_learning_metrics,
    export_feedback_dataset,
    persist_feedback_asset,
)
from backend.utils.response_helpers import api_response, error_response

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


@admin_bp.route("/feedback-samples", methods=["GET", "POST"])
def feedback_samples():
    if request.method == "GET":
        items = FeedbackSample.query.order_by(FeedbackSample.timestamp.desc()).all()
        return jsonify({"success": True, "items": [sample.to_dict() for sample in items]}), 200

    payload = request.get_json(silent=True) or {}
    if not payload:
        payload = request.form.to_dict() or {}

    image = payload.get("image") or payload.get("imageUrl") or payload.get("image_url")
    crop_image = payload.get("cropImage") or payload.get("crop_image") or payload.get("croppedFoodImage") or payload.get("cropped_food_image")
    original_uploaded_image_path = payload.get("originalUploadedImagePath") or payload.get("original_uploaded_image_path")
    cropped_food_image_path = payload.get("croppedFoodImagePath") or payload.get("cropped_food_image_path") or crop_image
    raw_yolo_prediction = payload.get("rawYoloPrediction") or payload.get("raw_yolo_prediction") or payload.get("yoloPrediction") or payload.get("yolo_prediction") or payload.get("prediction")
    menu_adjusted_prediction = payload.get("menuAdjustedPrediction") or payload.get("menu_adjusted_prediction") or payload.get("menuPrediction") or payload.get("menu_prediction")
    final_prediction = payload.get("finalPrediction") or payload.get("final_prediction") or payload.get("correction") or payload.get("finalDish") or payload.get("final_dish")
    corrected_prediction = payload.get("correctedPrediction") or payload.get("corrected_prediction") or payload.get("correctedDish") or payload.get("corrected_dish")
    confidence = payload.get("confidence", payload.get("confidenceScore", payload.get("confidence_score", 0.0)))
    quantity = payload.get("quantity", 1)
    user_id = payload.get("userId") or payload.get("user_id")
    status = str(payload.get("status", "confirmed") or "confirmed").lower()
    reason = payload.get("reason")
    meal_type = payload.get("mealType") or payload.get("meal_type")
    menu_day = payload.get("menuDay") or payload.get("menu_day") or payload.get("day")
    day = payload.get("day") or menu_day
    month = payload.get("month")
    year = payload.get("year")
    menu_item = payload.get("menuItem") or payload.get("menu_item")
    bounding_boxes = payload.get("boundingBoxes") or payload.get("bounding_boxes") or payload.get("boundingBoxCoordinates") or payload.get("bounding_box_coordinates")
    raw_yolo_class_id = payload.get("rawYoloClassId") or payload.get("raw_yolo_class_id")
    menu_matched_dish = payload.get("menuMatchedDish") or payload.get("menu_matched_dish") or payload.get("menuMatched") or payload.get("menu_matched")
    final_dish = payload.get("finalDish") or payload.get("final_dish") or final_prediction
    corrected_dish = payload.get("correctedDish") or payload.get("corrected_dish") or corrected_prediction
    model_version = payload.get("modelVersion") or payload.get("model_version")

    if not image or not raw_yolo_prediction:
        return error_response("image and rawYoloPrediction are required.", 400)

    if status not in {"confirmed", "corrected", "rejected"}:
        return error_response("status must be one of: confirmed, corrected, rejected.", 400)

    stored_image = persist_feedback_asset(image, "image")
    stored_crop = persist_feedback_asset(crop_image or cropped_food_image_path, "crop")

    if original_uploaded_image_path:
        stored_original = persist_feedback_asset(original_uploaded_image_path, "image")
    else:
        stored_original = stored_image

    if cropped_food_image_path and not stored_crop:
        stored_crop = persist_feedback_asset(cropped_food_image_path, "crop")

    sample = FeedbackSample(
        image=stored_image or str(image),
        original_uploaded_image_path=(stored_original or str(original_uploaded_image_path) or (stored_image or str(image))),
        cropped_food_image_path=(stored_crop or str(cropped_food_image_path)) if (stored_crop or cropped_food_image_path) else None,
        raw_yolo_prediction=str(raw_yolo_prediction),
        menu_adjusted_prediction=str(menu_adjusted_prediction) if menu_adjusted_prediction else None,
        final_prediction=str(final_prediction) if final_prediction else None,
        corrected_prediction=str(corrected_prediction) if corrected_prediction else None,
        confidence=float(confidence or 0.0),
        confidence_score=float(payload.get("confidenceScore", payload.get("confidence_score", confidence or 0.0)) or 0.0),
        quantity=int(quantity or 1),
        raw_yolo_class_id=str(raw_yolo_class_id) if raw_yolo_class_id is not None else None,
        menu_matched_dish=str(menu_matched_dish) if menu_matched_dish else None,
        final_dish=str(final_dish) if final_dish else None,
        corrected_dish=str(corrected_dish) if corrected_dish else None,
        meal_type=str(meal_type) if meal_type else None,
        day=str(day) if day else None,
        month=str(month) if month else None,
        year=str(year) if year else None,
        menu_day=str(menu_day) if menu_day else None,
        menu_item=str(menu_item) if menu_item else None,
        bounding_box_coordinates=json.dumps(bounding_boxes) if isinstance(bounding_boxes, (list, dict)) else str(bounding_boxes) if bounding_boxes else None,
        bounding_boxes=json.dumps(bounding_boxes) if isinstance(bounding_boxes, (list, dict)) else str(bounding_boxes) if bounding_boxes else None,
        model_version=str(model_version) if model_version else None,
        user_id=user_id,
        status=status,
        timestamp=datetime.utcnow(),
        reason=str(reason) if reason else None,
        yolo_prediction=str(raw_yolo_prediction),
    )
    if status == "corrected" and corrected_prediction:
        sample.final_prediction = str(corrected_prediction)
        sample.final_dish = str(corrected_dish or corrected_prediction)
        sample.corrected_prediction = str(corrected_prediction)
        sample.corrected_dish = str(corrected_dish or corrected_prediction)
    elif status == "rejected":
        sample.final_prediction = None
        sample.final_dish = None

    db.session.add(sample)
    db.session.commit()

    return api_response(sample.to_dict(), message="Feedback sample stored.")


@admin_bp.route("/learning-metrics", methods=["GET"])
def learning_metrics():
    return jsonify({"success": True, **build_learning_metrics()}), 200


@admin_bp.route("/export-feedback", methods=["GET"])
def export_feedback():
    export_format = (request.args.get("format") or "csv").lower()
    rows = FeedbackSample.query.order_by(FeedbackSample.timestamp.desc()).all()

    if export_format == "json":
        payload = [{
            "image": row.image,
            "cropImage": row.cropped_food_image_path,
            "prediction": row.raw_yolo_prediction or row.yolo_prediction or "",
            "correction": row.corrected_prediction or row.final_prediction if row.status == "corrected" else "",
            "confidence": row.confidence,
            "timestamp": row.timestamp.isoformat() if row.timestamp else None,
        } for row in rows]
        return jsonify({"success": True, "format": "json", "items": payload}), 200

    if export_format not in {"csv", "json"}:
        return error_response("format must be csv or json.", 400)

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["image", "cropImage", "prediction", "correction", "confidence", "timestamp"])
    writer.writeheader()
    for row in rows:
        writer.writerow({
            "image": row.image,
            "cropImage": row.cropped_food_image_path or "",
            "prediction": row.raw_yolo_prediction or row.yolo_prediction or "",
            "correction": row.corrected_prediction or row.final_prediction if row.status == "corrected" else "",
            "confidence": row.confidence,
            "timestamp": row.timestamp.isoformat() if row.timestamp else "",
        })

    csv_payload = output.getvalue()
    return Response(csv_payload, mimetype="text/csv", headers={
        "Content-Disposition": "attachment; filename=feedback_export.csv"
    })


@admin_bp.route("/export-feedback-dataset", methods=["GET"])
def export_feedback_dataset_route():
    export_format = (request.args.get("format") or "csv").lower()
    manifest = export_feedback_dataset(export_format)

    if export_format == "json":
        return jsonify({"success": True, **manifest}), 200

    if export_format not in {"csv", "json"}:
        return error_response("format must be csv or json.", 400)

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["image", "crop_image", "label", "corrected_label", "confidence", "timestamp", "meal_type", "day", "month", "year", "model_version"])
    writer.writeheader()
    for item in manifest["items"]:
        writer.writerow({
            "image": item["image"],
            "crop_image": item.get("crop_image") or "",
            "label": item["label"],
            "corrected_label": item["corrected_label"],
            "confidence": item["confidence"],
            "timestamp": item["timestamp"],
            "meal_type": item.get("meal_type"),
            "day": item.get("day"),
            "month": item.get("month"),
            "year": item.get("year"),
            "model_version": item.get("model_version"),
        })

    csv_payload = output.getvalue()
    return Response(csv_payload, mimetype="text/csv", headers={
        "Content-Disposition": "attachment; filename=feedback_dataset.csv"
    })
