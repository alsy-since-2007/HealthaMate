import os
import json
import uuid
import base64
import binascii
import logging
import math
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from threading import Lock
from pathlib import Path
from flask import Blueprint, request, jsonify, current_app, has_app_context
from werkzeug.utils import secure_filename

from models import (
    db,
    DetectedMeal,
    FeedbackSample,
    FoodItem,
    MealHistory,
    PortionScan,
    PortionScanItem,
)
from services.yolo_service import (
    MAX_IMAGE_DIMENSION,
    MAX_IMAGE_PIXELS,
    YOLOService,
    get_yolo_service,
)
from services.menu_matching_service import MenuMatchingService
from services.segmentation_service import SegmentationService
from services.depth_estimation_service import DepthEstimationService
from services.volume_estimation_service import VolumeEstimationService
from services.nutrition_service import NutritionService
from services.portion_calibration_service import get_portion_settings, save_portion_settings
from services.recommendation_service import RecommendationService
from services.feedback_dataset_service import persist_feedback_asset
from services.detection_postprocessing_service import (
    aggregate_fruit_predictions,
    filter_duplicate_fruit_detections,
)
from utils.auth_middleware import optional_jwt
from utils.food_categories import is_rice_food
from utils.numeric import safe_float, safe_round
from utils.response_helpers import api_response, error_response

detect_bp = Blueprint("detect", __name__, url_prefix="/detect")
logger = logging.getLogger(__name__)

# Initialize services lazily to avoid startup crashes when YOLO/OpenCV are unavailable.
yolo_engine = None
segmentation_engine = SegmentationService()
depth_engine = DepthEstimationService()
YOLO_TIMEOUT_SECONDS = 8
DEPTH_TIMEOUT_SECONDS = 4
REQUEST_TIMEOUT_SECONDS = 14
_yolo_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="healthmate-yolo")
_depth_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="healthmate-depth")
_yolo_job_lock = Lock()
_depth_job_lock = Lock()


def _depth_fallback(image_width, image_height, reason):
    return {
        "depthMap": None,
        "depthConfidence": 0.0,
        "modelAvailable": False,
        "modelId": depth_engine.model_id,
        "fallbackReason": reason,
        "imageWidth": image_width,
        "imageHeight": image_height,
        "trayBounds": None,
        "trayBoundaryConfidence": 0.0,
    }


def _unavailable_nutrition(food_name, weight):
    return {
        "foodName": food_name,
        "weightGrams": safe_round(weight, 1),
        "calories": None,
        "protein": None,
        "carbs": None,
        "fat": None,
        "fiber": None,
        "nutritionAvailable": False,
        "nutritionSource": "unavailable",
        "isEstimated": False,
        "foodItemId": None,
    }


def _unavailable_volume(detection):
    confidence = safe_float(detection.get("confidence"))
    if confidence is None:
        confidence = safe_float(detection.get("confidencePercentage"))
        confidence = confidence / 100 if confidence is not None else None
    return {
        "boxId": detection.get("boxId"),
        "foodClass": detection.get("foodClass"),
        "areaCm2": None,
        "depthMm": None,
        "averageDepthCm": None,
        "maxDepthCm": None,
        "foodAreaPixels": None,
        "pixelCoverage": None,
        "volumeCm3": None,
        "densityGperCm3": None,
        "estimatedWeight": None,
        "detectorConfidence": confidence,
        "depthConfidence": None,
        "portionConfidence": None,
        "confidence": confidence,
        "confidencePercentage": safe_round(confidence * 100 if confidence is not None else None, 0),
        "isCountBased": False,
        "estimationMethod": "UNAVAILABLE",
        "fallbackNotice": "Portion estimation unavailable.",
        "fallbackReason": "portion_estimation_unavailable",
    }


def _json_safe(value):
    if isinstance(value, dict):
        return {key: _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if hasattr(value, "item"):
        try:
            return _json_safe(value.item())
        except (TypeError, ValueError):
            return None
    return value


def _estimate_depth_with_timeout(image_path, tray_length_cm, tray_width_cm, image_width, image_height):
    if not _depth_job_lock.acquire(blocking=False):
        logger.warning("[SCAN] Depth estimation already running; using area fallback.")
        return _depth_fallback(image_width, image_height, "depth_estimation_busy")

    def estimate():
        try:
            return depth_engine.estimate_depth_map(
                image_source=image_path,
                tray_length_cm=tray_length_cm,
                tray_width_cm=tray_width_cm,
            )
        finally:
            _depth_job_lock.release()

    try:
        future = _depth_executor.submit(estimate)
    except Exception:
        _depth_job_lock.release()
        logger.exception("[SCAN] Could not start depth estimation.")
        return _depth_fallback(image_width, image_height, "depth_estimation_unavailable")

    try:
        return future.result(timeout=DEPTH_TIMEOUT_SECONDS)
    except FutureTimeoutError:
        if future.cancel():
            _depth_job_lock.release()
        logger.warning("[SCAN] Depth estimation exceeded %.1f seconds.", DEPTH_TIMEOUT_SECONDS)
        return _depth_fallback(image_width, image_height, "depth_estimation_timeout")
    except Exception:
        logger.exception("[SCAN] Depth estimation failed; using area fallback.")
        return _depth_fallback(image_width, image_height, "depth_estimation_unavailable")


def _run_yolo_with_timeout(image_source, meal_type, day_of_week):
    global yolo_engine
    if not _yolo_job_lock.acquire(blocking=False):
        return None, {"success": False, "error": "YOLO is still processing a previous scan."}, False

    def detect():
        global yolo_engine
        try:
            engine = get_yolo_service()
            yolo_engine = engine
            if engine is None:
                return None, {"success": False, "error": "YOLO model unavailable"}
            result = engine.detect_food_classes(
                image_source=image_source,
                meal_type=meal_type,
                day_of_week=day_of_week,
            )
            if not isinstance(result, dict):
                return engine, {"success": False, "error": "Invalid YOLO response"}
            return engine, result
        finally:
            _yolo_job_lock.release()

    try:
        future = _yolo_executor.submit(detect)
    except Exception:
        _yolo_job_lock.release()
        logger.exception("[SCAN] Could not start YOLO detection.")
        return None, {"success": False, "error": "Unable to start food detection."}, False

    try:
        engine, result = future.result(timeout=YOLO_TIMEOUT_SECONDS)
        return engine, result, False
    except FutureTimeoutError:
        if future.cancel():
            _yolo_job_lock.release()
        return None, {
            "success": False,
            "error": "YOLO_TIMEOUT",
        }, True
    except Exception:
        logger.exception("[SCAN] YOLO detection failed.")
        return None, {"success": False, "error": "YOLO detection failed."}, False


@detect_bp.route("/portion-settings", methods=["GET", "PUT"])
@optional_jwt
def manage_portion_settings():
    if not getattr(request, "user", None) or request.user.role not in ("ADMIN", "MESS_MANAGER"):
        return error_response("Administrator access is required.", 403)
    if request.method == "GET":
        return api_response(get_portion_settings())
    try:
        settings = save_portion_settings(request.get_json(silent=True) or {})
        return api_response(settings, message="Portion settings saved.")
    except ValueError as exc:
        db.session.rollback()
        return error_response(str(exc), 400)
    except Exception:
        db.session.rollback()
        logger.exception("Could not save food portion settings.")
        return error_response("Unable to save portion settings.", 500)


def _capture_feedback_sample(image_path: str | None, image_url: str | None, meal_type: str, day_of_week: str, detections: list, mapped_dishes: list, user_id: str | None):
    """Persist the live-detection result into the learning feedback table using the existing self-learning model."""
    if not image_path and not image_url:
        return None
    if not detections:
        return None
    if not has_app_context():
        return None

    try:
        from PIL import Image

        image_value = image_path or image_url
        original_image = persist_feedback_asset(image_value, "image") or image_value

        crop_image_path = None
        first_box = None
        for det in detections:
            coords = det.get("boundingBox") or det.get("coordinates") or {}
            if coords:
                first_box = coords
                break

        if image_path and first_box and isinstance(first_box, dict):
            try:
                img = Image.open(image_path).convert("RGB")
                x = max(0, int(float(first_box.get("x1", first_box.get("x", 0)))))
                y = max(0, int(float(first_box.get("y1", first_box.get("y", 0)))))
                x2 = max(0, int(float(first_box.get("x2", first_box.get("x", 0) + first_box.get("width", 10)))))
                y2 = max(0, int(float(first_box.get("y2", first_box.get("y", 0) + first_box.get("height", 10)))))
                crop = img.crop((x, y, max(x2, x + 10), max(y2, y + 10)))
                crop_path = Path(image_path).with_name(f"crop_{uuid.uuid4().hex}.png")
                crop.save(crop_path)
                crop_image_path = persist_feedback_asset(str(crop_path), "crop") or str(crop_path)
            except Exception:
                crop_image_path = None

        raw_prediction = (detections[0].get("foodClass") or detections[0].get("detectedClass") or detections[0].get("genericClass") or "unknown").strip()
        final_prediction = (mapped_dishes[0] if mapped_dishes else raw_prediction)
        confidence_values = [float(det.get("confidence", 0.0) or det.get("confidencePercentage", 0.0) / 100.0) for det in detections if det.get("confidence") is not None or det.get("confidencePercentage") is not None]
        confidence_value = max(confidence_values) if confidence_values else 0.0
        payload = {
            "image": original_image,
            "cropImage": crop_image_path,
            "originalUploadedImagePath": image_path or image_url,
            "rawYoloPrediction": raw_prediction,
            "menuAdjustedPrediction": final_prediction,
            "finalPrediction": final_prediction,
            "confidence": confidence_value,
            "confidenceScore": confidence_value,
            "quantity": len(detections),
            "userId": user_id,
            "status": "confirmed",
            "mealType": meal_type,
            "menuDay": day_of_week,
            "day": day_of_week,
            "month": str(__import__('datetime').datetime.utcnow().month),
            "year": str(__import__('datetime').datetime.utcnow().year),
            "modelVersion": getattr(yolo_engine, "model_path", "best.pt"),
            "boundingBoxes": [
                {
                    "boxId": det.get("boxId"),
                    "detectedClass": det.get("detectedClass") or det.get("foodClass"),
                    "confidence": det.get("confidence"),
                    "confidencePercentage": det.get("confidencePercentage"),
                    "coordinates": det.get("coordinates") or det.get("boundingBox"),
                }
                for det in detections
            ],
        }

        sample = FeedbackSample(
            image=str(payload["image"]),
            original_uploaded_image_path=str(payload["originalUploadedImagePath"]),
            cropped_food_image_path=str(crop_image_path) if crop_image_path else None,
            raw_yolo_prediction=str(payload["rawYoloPrediction"]),
            menu_adjusted_prediction=str(payload["menuAdjustedPrediction"]),
            final_prediction=str(payload["finalPrediction"]),
            confidence=float(payload["confidence"] or 0.0),
            confidence_score=float(payload["confidenceScore"] or 0.0),
            quantity=int(payload["quantity"] or 1),
            menu_matched_dish=str(payload["menuAdjustedPrediction"]) if payload.get("menuAdjustedPrediction") else None,
            final_dish=str(payload["finalPrediction"]) if payload.get("finalPrediction") else None,
            meal_type=str(payload.get("mealType")) if payload.get("mealType") else None,
            day=str(payload.get("day")) if payload.get("day") else None,
            month=str(payload.get("month")) if payload.get("month") else None,
            year=str(payload.get("year")) if payload.get("year") else None,
            menu_day=str(payload.get("menuDay")) if payload.get("menuDay") else None,
            bounding_box_coordinates=json.dumps(payload.get("boundingBoxes")),
            bounding_boxes=json.dumps(payload.get("boundingBoxes")),
            model_version=str(payload.get("modelVersion")) if payload.get("modelVersion") else None,
            user_id=str(user_id) if user_id else None,
            status="confirmed",
            yolo_prediction=str(payload["rawYoloPrediction"]),
            timestamp=__import__('datetime').datetime.utcnow(),
        )
        db.session.add(sample)
        db.session.commit()
        return sample
    except Exception:
        if has_app_context():
            db.session.rollback()
        logger.exception("Auto feedback capture failed; scan result is preserved.")
        return None


@detect_bp.route("", methods=["POST"])
@detect_bp.route("/", methods=["POST"])
@optional_jwt
def detect_food_pipeline():
    """HealthMate Complete AI Pipeline Endpoint.
    Executes:
    1. Food Detection Engine (YOLO)
    2. Menu Intelligence Engine (IIM Sambalpur Mess Menu)
    3. Food Segmentation Engine (Polygon & Compartments)
    4. Depth Estimation Engine (Height & Surface Profile)
    5. Volume Estimation Engine (Tray Dimensions & Mass in Grams)
    6. Nutrition Calculation Engine (Macros & Micronutrients)
    7. User Health & Recommendation Engine (Personalized Insights)
    """
    supplied_request_id = request.headers.get("X-Request-ID", "")
    scan_id = "".join(
        character
        for character in supplied_request_id
        if character.isalnum() or character in "-_"
    )[:64] or str(uuid.uuid4())
    scan_started = time.perf_counter()
    stage_timings = {
        "imageDecodeMs": 0.0,
        "yoloMs": 0.0,
        "depthMs": 0.0,
        "menuMatchingMs": 0.0,
        "nutritionMs": 0.0,
        "responseBuildMs": 0.0,
        "totalMs": 0.0,
    }
    current_stage = "request parsing"
    image_path = None
    image_url = None
    meal_type = "LUNCH"
    day_of_week = None
    save_to_history = True
    user_confirmed = False
    debug_mode = False

    logger.info(
        "[SCAN] requestId=%s SCAN_START contentLength=%s",
        scan_id,
        request.content_length,
    )

    def log_scan_failure(stage, reason):
        stage_timings["totalMs"] = (time.perf_counter() - scan_started) * 1000
        logger.warning(
            "[SCAN] requestId=%s SCAN_FAILED stage=%s reason=%s imageDecodeMs=%.1f yoloMs=%.1f depthMs=%.1f menuMatchingMs=%.1f nutritionMs=%.1f responseBuildMs=%.1f totalMs=%.1f",
            scan_id,
            stage,
            reason,
            stage_timings["imageDecodeMs"],
            stage_timings["yoloMs"],
            stage_timings["depthMs"],
            stage_timings["menuMatchingMs"],
            stage_timings["nutritionMs"],
            stage_timings["responseBuildMs"],
            stage_timings["totalMs"],
        )

    # 1. Parse Input (Multipart File vs JSON Payload)
    if request.is_json:
        body = request.get_json(silent=True)
        if not isinstance(body, dict):
            log_scan_failure("request parsing", "invalid_json_object")
            return error_response("A valid JSON object is required.", 400)
        image_url = body.get("imageUrl") or body.get("image")
        if image_url is not None and not isinstance(image_url, str):
            log_scan_failure("request validation", "invalid_image_field")
            return error_response("Image must be a URL or encoded image string.", 400)
        meal_type = body.get("mealType", "LUNCH")
        if not isinstance(meal_type, str):
            log_scan_failure("request validation", "invalid_meal_type")
            return error_response("Meal type must be a string.", 400)
        meal_type = meal_type.upper()
        day_of_week = body.get("dayOfWeek")
        if day_of_week is not None and not isinstance(day_of_week, str):
            log_scan_failure("request validation", "invalid_day_of_week")
            return error_response("Day of week must be a string.", 400)
        save_to_history = body.get("saveToHistory", True)
        user_confirmed = body.get("userConfirmed") is True
        debug_mode = body.get("debugMode") is True

        # Handle Base64 Data URL or raw base64 string
        if image_url and (image_url.startswith("data:image") or (len(image_url) > 200 and not os.path.exists(image_url) and not image_url.startswith("http"))):
            upload_dir = Path(current_app.config.get("UPLOAD_FOLDER", "backend/uploads"))
            upload_dir.mkdir(parents=True, exist_ok=True)
            header, encoded = image_url.split(",", 1) if "," in image_url else ("", image_url)
            ext = "png" if "image/png" in header else "jpg"
            filename = f"{uuid.uuid4().hex}.{ext}"
            dest = upload_dir / filename
            try:
                decoded_image = base64.b64decode(encoded, validate=True)
            except (binascii.Error, ValueError):
                logger.warning("[SCAN] scanId=%s invalid base64 image", scan_id)
                log_scan_failure("image decoding", "invalid_base64")
                return jsonify({"success": False, "error": "INVALID_IMAGE"}), 400
            try:
                with open(dest, "wb") as f:
                    f.write(decoded_image)
            except OSError:
                logger.exception("[SCAN] scanId=%s could not store base64 image", scan_id)
                log_scan_failure("image storage", "image_storage_failed")
                return jsonify({"success": False, "error": "IMAGE_STORAGE_FAILED"}), 500
            image_path = str(dest)
            image_url = f"/uploads/{filename}"
    else:
        # Check for form data / file upload
        meal_type = request.form.get("mealType", "LUNCH").upper()
        day_of_week = request.form.get("dayOfWeek")
        save_to_history = request.form.get("saveToHistory", "true").lower() == "true"
        user_confirmed = request.form.get("userConfirmed", "false").lower() == "true"
        debug_mode = request.form.get("debugMode", "false").lower() == "true"
        image_url = request.form.get("imageUrl") or request.form.get("image")

        file_keys = ["image", "file", "photo", "trayImage"]
        file = next((request.files.get(k) for k in file_keys if k in request.files), None)
        if file and file.filename:
            upload_dir = Path(current_app.config.get("UPLOAD_FOLDER", "backend/uploads"))
            upload_dir.mkdir(parents=True, exist_ok=True)
            ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else "jpg"
            filename = f"{uuid.uuid4().hex}.{ext}"
            dest = upload_dir / filename
            try:
                file.save(dest)
            except OSError:
                logger.exception("[SCAN] Could not store uploaded image.")
                log_scan_failure("image storage", "image_storage_failed")
                return error_response("Uploaded image could not be stored.", 500)
            image_path = str(dest)
            image_url = f"/uploads/{filename}"

    if not image_path and not image_url:
        log_scan_failure("request validation", "image_missing")
        return jsonify({"success": False, "error": "INVALID_IMAGE"}), 400

    # Resolve local /uploads/ URL to local disk path if not already set
    if not image_path and image_url and image_url.startswith("/uploads/"):
        upload_dir = Path(current_app.config.get("UPLOAD_FOLDER", "backend/uploads"))
        rel_file = upload_dir / image_url.replace("/uploads/", "")
        if rel_file.exists():
            image_path = str(rel_file)

    # Default day of week if not supplied
    if not day_of_week:
        day_of_week = MenuMatchingService.get_current_day_of_week()
    else:
        day_of_week = day_of_week.upper()
    user_id = request.user_id if getattr(request, "user_id", None) else None
    is_admin = bool(
        getattr(request, "user", None)
        and request.user.role in ("ADMIN", "MESS_MANAGER")
    )

    try:
        current_stage = "image decode"
        image_decode_started = time.perf_counter()
        image_width = None
        image_height = None
        image_size_bytes = None
        if image_path:
            from PIL import Image, ImageOps

            image_size_bytes = Path(image_path).stat().st_size
            try:
                with Image.open(image_path) as scan_image:
                    source_width, source_height = scan_image.size
                    if source_width * source_height > MAX_IMAGE_PIXELS:
                        log_scan_failure("image validation", "image_too_large")
                        return jsonify({"success": False, "error": "IMAGE_TOO_LARGE"}), 413
                    image_format = scan_image.format or "JPEG"
                    prepared_image = ImageOps.exif_transpose(scan_image)
                    if max(prepared_image.size) > MAX_IMAGE_DIMENSION:
                        prepared_image.thumbnail(
                            (MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION),
                            Image.Resampling.LANCZOS,
                        )
                    else:
                        prepared_image.load()
                    image_width, image_height = prepared_image.size
                if (image_width, image_height) != (source_width, source_height):
                    prepared_image.save(image_path, format=image_format)
            except Exception:
                logger.warning("[SCAN] scanId=%s invalid uploaded image", scan_id, exc_info=True)
                try:
                    Path(image_path).unlink(missing_ok=True)
                except OSError:
                    logger.exception("[SCAN] scanId=%s could not remove invalid image", scan_id)
                log_scan_failure("image decoding", "invalid_image")
                return jsonify({"success": False, "error": "INVALID_IMAGE"}), 400
        stage_timings["imageDecodeMs"] = (time.perf_counter() - image_decode_started) * 1000
        logger.info(
            "[SCAN] requestId=%s IMAGE_RECEIVED imageDecodeMs=%.1f image=%s bytes=%s resolution=%sx%s",
            scan_id,
            stage_timings["imageDecodeMs"],
            image_path or "remote-or-inline",
            image_size_bytes,
            image_width,
            image_height,
        )

        current_stage = "YOLO"
        yolo_started = time.perf_counter()
        logger.info("[SCAN] requestId=%s YOLO_START", scan_id)
        # =========================================================
        # STAGE 1: FOOD DETECTION ENGINE (YOLO)
        # =========================================================
        yolo_engine, detection_result, yolo_timed_out = _run_yolo_with_timeout(
            image_source=image_path or image_url,
            meal_type=meal_type,
            day_of_week=day_of_week,
        )
        stage_timings["yoloMs"] = (time.perf_counter() - yolo_started) * 1000
        logger.info(
            "[SCAN] requestId=%s YOLO_DONE yoloMs=%.1f success=%s",
            scan_id,
            stage_timings["yoloMs"],
            detection_result.get("success", True),
        )
        if not detection_result.get("success", True):
            logger.error(
                "[SCAN] scanId=%s YOLO failed after %.1f ms: %s",
                scan_id,
                (time.perf_counter() - yolo_started) * 1000,
                detection_result.get("error"),
            )
            error_code = (
                "YOLO_TIMEOUT"
                if yolo_timed_out
                else "YOLO_BUSY"
                if "still processing" in str(detection_result.get("error", "")).lower()
                else "YOLO_UNAVAILABLE"
            )
            logger.error(
                "[SCAN] requestId=%s SCAN_FAILED stage=YOLO imageDecodeMs=%.1f yoloMs=%.1f depthMs=%.1f menuMatchingMs=%.1f nutritionMs=%.1f responseBuildMs=%.1f totalMs=%.1f",
                scan_id,
                stage_timings["imageDecodeMs"],
                stage_timings["yoloMs"],
                stage_timings["depthMs"],
                stage_timings["menuMatchingMs"],
                stage_timings["nutritionMs"],
                stage_timings["responseBuildMs"],
                (time.perf_counter() - scan_started) * 1000,
            )
            return jsonify({"success": False, "error": error_code}), 504 if yolo_timed_out else 503
        generic_foods = detection_result["foods"]
        raw_detections = detection_result.get("detections", [])
        if not isinstance(raw_detections, list):
            logger.error("[SCAN] scanId=%s YOLO detections response was not a list", scan_id)
            raw_detections = []
        raw_detections = [
            detection for detection in raw_detections
            if isinstance(detection, dict)
        ]
        before_duplicate_filter = len(raw_detections)
        raw_detections = filter_duplicate_fruit_detections(raw_detections)
        logger.info(
            "[SCAN] scanId=%s Duplicate filtering completed removed=%s",
            scan_id,
            before_duplicate_filter - len(raw_detections),
        )
        logger.info(
            "[SCAN] scanId=%s YOLO: %.1f ms detections=%s",
            scan_id,
            (time.perf_counter() - yolo_started) * 1000,
            len(raw_detections),
        )

        # =========================================================
        # STAGE 1.5: MENU INTELLIGENCE CONSOLIDATION & PIECE COUNTING
        # =========================================================
        # 1. Count discrete pieces for piece-based foods (Chicken, Paneer, Kofta, Pakora, Egg)
        piece_counts_by_class = {}
        for d in raw_detections:
            f_norm = (d.get("foodClass") or "").lower()
            for key in ["chicken", "paneer", "kofta", "pakora", "egg"]:
                if key in f_norm:
                    piece_counts_by_class[key] = piece_counts_by_class.get(key, 0) + 1

        has_chicken = "chicken" in piece_counts_by_class
        has_paneer = "paneer" in piece_counts_by_class

        consolidated_detections = []
        seen_piece_classes = set()

        for det in raw_detections:
            f_cls = (det.get("foodClass") or "").lower()

            # Absorb Gravy into Chicken Curry or Paneer if present together
            if f_cls == "gravy" and has_chicken:
                continue
            if f_cls == "gravy" and has_paneer:
                continue

            # Check if this is a piece-based class with multiple detected pieces
            matched_p_key = next((k for k in ["chicken", "paneer", "kofta", "pakora", "egg"] if k in f_cls), None)
            if matched_p_key:
                if matched_p_key in seen_piece_classes:
                    # Additional piece of the same dish on the tray -> already counted
                    continue
                seen_piece_classes.add(matched_p_key)

                det_cnt = piece_counts_by_class.get(matched_p_key, 1)
                det["pieceCount"] = det_cnt
                det["detectedCount"] = det_cnt

                if matched_p_key == "chicken" and any((d.get("foodClass") or "").lower() == "gravy" for d in raw_detections):
                    det["detectedClass"] = "Chicken + Gravy"

            consolidated_detections.append(det)

        raw_detections = consolidated_detections

        # =========================================================
        # STAGE 2: MENU INTELLIGENCE ENGINE
        # =========================================================
        current_stage = "menu matching"
        menu_matching_started = time.perf_counter()
        mapped_foods_meta = {}
        for det in raw_detections:
            g_class = det.get("detectedClass") or det.get("genericClass") or det.get("foodClass")
            try:
                mapping = MenuMatchingService.map_generic_to_dish(
                    generic_class=g_class,
                    day_of_week=day_of_week,
                    meal_type=meal_type,
                )
            except Exception:
                logger.exception(
                    "[SCAN] scanId=%s menu matching failed for boxId=%s; keeping detected label",
                    scan_id,
                    det.get("boxId"),
                )
                mapping = None
            if not isinstance(mapping, dict):
                mapping = {
                    "mappedDish": g_class or det.get("foodClass") or "Food",
                    "menuMatchFound": False,
                    "menuContextAvailable": False,
                    "candidateMenuItems": [],
                    "requiresMenuChoice": False,
                }
            mapped_foods_meta[det["boxId"]] = mapping
        logger.info(
            "[SCAN] requestId=%s MATCHING_DONE menuMatchingMs=%.1f",
            scan_id,
            (time.perf_counter() - menu_matching_started) * 1000,
        )
        stage_timings["menuMatchingMs"] = (time.perf_counter() - menu_matching_started) * 1000

        # =========================================================
        # STAGE 3: FOOD SEGMENTATION ENGINE
        # =========================================================
        current_stage = "segmentation"
        segmentation_started = time.perf_counter()
        try:
            segmented_items = segmentation_engine.segment_food_items(raw_detections)
            if not isinstance(segmented_items, list):
                raise TypeError("Segmentation service returned an invalid response.")
            segmented_items = [
                segment for segment in segmented_items
                if isinstance(segment, dict)
            ]
        except Exception:
            logger.exception(
                "[SCAN] scanId=%s segmentation failed; preserving food detections",
                scan_id,
            )
            segmented_items = [
                {
                    "boxId": detection.get("boxId"),
                    "foodClass": detection.get("foodClass"),
                    "compartmentSlot": detection.get("compartmentSlot"),
                    "areaCm2": None,
                    "polygonPoints": [],
                    "segmentationConfidence": None,
                }
                for detection in raw_detections
            ]
        segments_by_box = {
            segment.get("boxId"): segment
            for segment in segmented_items
            if segment.get("boxId") is not None
        }
        for detection in raw_detections:
            if detection.get("boxId") not in segments_by_box:
                segment = {
                    "boxId": detection.get("boxId"),
                    "foodClass": detection.get("foodClass"),
                    "compartmentSlot": detection.get("compartmentSlot"),
                    "areaCm2": None,
                    "polygonPoints": [],
                    "segmentationConfidence": None,
                }
                segmented_items.append(segment)
                segments_by_box[detection.get("boxId")] = segment
        logger.info(
            "[SCAN] scanId=%s Segmentation: %.1f ms",
            scan_id,
            (time.perf_counter() - segmentation_started) * 1000,
        )

        # =========================================================
        # STAGE 4: DEPTH ESTIMATION ENGINE
        # =========================================================
        current_stage = "depth estimation"
        depth_started = time.perf_counter()
        portion_settings = get_portion_settings()
        rice_detections = []
        logger.info(
            "[SCAN] requestId=%s DEPTH_START",
            scan_id,
        )
        for detection in raw_detections:
            mapping = mapped_foods_meta.get(detection.get("boxId"), {})
            matched_dish = (
                mapping.get("mappedDish")
                if mapping.get("menuMatchFound")
                else None
            )
            if is_rice_food(
                detection.get("foodClass"),
                detection.get("detectedClass"),
                detection.get("genericClass"),
                matched_dish,
            ):
                rice_detections.append(detection)
        depth_items = []
        if rice_detections:
            logger.info(
                "[SCAN] requestId=%s DEPTH_REQUIRED riceDetections=%s",
                scan_id,
                len(rice_detections),
            )
            depth_result = _estimate_depth_with_timeout(
                image_path=image_path,
                tray_length_cm=portion_settings["trayLengthCm"],
                tray_width_cm=portion_settings["trayWidthCm"],
                image_width=image_width,
                image_height=image_height,
            )
            if not isinstance(depth_result, dict):
                depth_result = _depth_fallback(
                    image_width, image_height, "depth_estimation_unavailable"
                )
            try:
                depth_items = depth_engine.measure_regions(
                    rice_detections,
                    depth_result,
                    tray_length_cm=portion_settings["trayLengthCm"],
                    tray_width_cm=portion_settings["trayWidthCm"],
                    tray_depth_cm=portion_settings["trayDepthCm"],
                ) or []
            except Exception:
                logger.exception(
                    "[SCAN] scanId=%s rice depth measurement failed; using area fallback",
                    scan_id,
                )
                depth_result = _depth_fallback(
                    image_width, image_height, "depth_measurement_unavailable"
                )
                depth_items = []
        else:
            depth_result = _depth_fallback(
                image_width, image_height, "depth_estimation_not_required"
            )
            logger.info(
                "[SCAN] scanId=%s Non-rice detection. Depth estimation skipped.",
                scan_id,
            )
        stage_timings["depthMs"] = (time.perf_counter() - depth_started) * 1000
        logger.info(
            "[SCAN] requestId=%s DEPTH_DONE depthMs=%.1f available=%s fallbackReason=%s",
            scan_id,
            stage_timings["depthMs"],
            depth_result.get("modelAvailable"),
            depth_result.get("fallbackReason"),
        )

        # =========================================================
        # STAGE 5: VOLUME ESTIMATION ENGINE (with Confidence & Count Rules)
        # =========================================================
        current_stage = "volume estimation"
        volume_started = time.perf_counter()
        user_counts = {}
        if request.is_json:
            user_counts = body.get("userCounts") or body.get("counts") or {}
        else:
            counts_str = request.form.get("userCounts")
            if counts_str:
                try:
                    user_counts = json.loads(counts_str)
                except Exception:
                    pass

        food_metadata = {}
        for det in raw_detections:
            metadata = dict(mapped_foods_meta.get(det["boxId"], {}))
            metadata["detectorConfidence"] = safe_float(det.get("confidence"))
            if metadata["detectorConfidence"] is None:
                confidence_percent = safe_float(det.get("confidencePercentage"))
                metadata["detectorConfidence"] = (
                    confidence_percent / 100
                    if confidence_percent is not None
                    else None
                )
            food_metadata[det["boxId"]] = metadata
        try:
            volume_items = VolumeEstimationService.estimate_volumes_and_weights(
                segmented_items,
                depth_items,
                user_counts=user_counts,
                food_metadata=food_metadata,
                density_table=portion_settings["densities"],
                fallback_fill_ratio=portion_settings["fallbackFillRatio"],
                tray_depth_cm=portion_settings["trayDepthCm"],
            )
            if not isinstance(volume_items, list):
                raise TypeError("Volume estimation service returned an invalid response.")
        except Exception:
            logger.exception(
                "[SCAN] scanId=%s volume estimation failed; preserving food detections",
                scan_id,
            )
            volume_items = [_unavailable_volume(detection) for detection in raw_detections]
        volumes_by_box = {
            item.get("boxId"): item
            for item in volume_items
            if isinstance(item, dict) and item.get("boxId") is not None
        }
        for detection in raw_detections:
            if detection.get("boxId") not in volumes_by_box:
                volumes_by_box[detection.get("boxId")] = _unavailable_volume(detection)
        volume_items = list(volumes_by_box.values())
        vol_by_box = volumes_by_box
        logger.info(
            "[SCAN] scanId=%s Volume Estimation: %.1f ms items=%s",
            scan_id,
            (time.perf_counter() - volume_started) * 1000,
            len(volume_items),
        )

        # =========================================================
        # STAGE 6: NUTRITION CALCULATION ENGINE
        # =========================================================
        current_stage = "nutrition calculation"
        nutrition_started = time.perf_counter()
        detailed_predictions = []
        dish_inputs = []
        dish_categories = []

        for det in raw_detections:
            box_id = det["boxId"]
            mapping = mapped_foods_meta.get(box_id, {})
            vol_info = vol_by_box.get(box_id, {})

            mapped_food_name = mapping.get("mappedDish", det.get("foodClass"))
            est_weight = safe_float(vol_info.get("estimatedWeight"))
            detector_confidence = safe_float(vol_info.get("detectorConfidence"))
            confidence = detector_confidence
            confidence_pct = safe_round(
                detector_confidence * 100 if detector_confidence is not None else None,
                0,
            )
            is_count = vol_info.get("isCountBased", False)
            is_piece_based = vol_info.get("isPieceBased", False)
            do_not_ask = vol_info.get("doNotAskUser", False)
            piece_cnt = vol_info.get("pieceCount")
            detected_cnt = vol_info.get("detectedCount")
            weight_display = vol_info.get("weightDisplay")
            if not isinstance(weight_display, str):
                rounded_weight = safe_round(est_weight, 0)
                weight_display = (
                    f"{int(rounded_weight)}g"
                    if rounded_weight is not None else "Not Available"
                )

            # Proportional nutrition calculation using MAPPED DISH
            try:
                item_nutri = NutritionService.calculate_dish_nutrition(
                    mapped_food_name,
                    est_weight,
                )
                if not isinstance(item_nutri, dict):
                    raise TypeError("Nutrition service returned an invalid response.")
            except Exception:
                logger.exception(
                    "[SCAN] scanId=%s nutrition failed for boxId=%s; nutrition marked unavailable",
                    scan_id,
                    box_id,
                )
                item_nutri = _unavailable_nutrition(mapped_food_name, est_weight)
            for numeric_field in (
                "calories", "protein", "carbs", "fat", "fiber",
                "weightGrams", "sodium", "potassium",
            ):
                if numeric_field in item_nutri:
                    item_nutri[numeric_field] = safe_float(item_nutri[numeric_field])
            nutrition_source = (
                "estimated"
                if item_nutri.get("isEstimated")
                else "menu_item"
                if mapping.get("menuMatchFound")
                else item_nutri.get("nutritionSource", "unavailable")
            )
            item_nutri["nutritionSource"] = nutrition_source
            try:
                food_item_dict = (
                    mapping.get("foodItem").to_dict()
                    if mapping.get("foodItem") else None
                )
            except Exception:
                logger.exception(
                    "[SCAN] scanId=%s matched food serialization failed for boxId=%s",
                    scan_id,
                    box_id,
                )
                food_item_dict = None
            seg_match = next((s for s in segmented_items if s.get("boxId") == box_id), None)

            detailed_item = {
                "boxId": box_id,
                "foodClass": det.get("foodClass"),
                "detectedClass": det.get("detectedClass", det.get("foodClass")),
                "genericClass": det.get("genericClass", det.get("foodClass")),
                "detectedLabel": det.get("genericClass") or det.get("detectedClass") or det.get("foodClass"),
                "foodName": mapped_food_name,
                "mappedDish": mapped_food_name,
                "matchedMenuItem": mapped_food_name if mapping.get("menuMatchFound") else None,
                "menuItemId": mapping.get("menuItemId"),
                "menuMatchFound": mapping.get("menuMatchFound", False),
                "candidateMenuItems": mapping.get("candidateMenuItems", []),
                "menuContextAvailable": mapping.get("menuContextAvailable", False),
                "requiresMenuChoice": mapping.get("requiresMenuChoice", False),
                "userConfirmed": False,
                "confidence": confidence,
                "confidencePercentage": confidence_pct,
                "detectorConfidence": detector_confidence,
                "depthConfidence": safe_float(vol_info.get("depthConfidence")),
                "portionConfidence": safe_float(vol_info.get("portionConfidence")),
                "isCountBased": is_count,
                "isPieceBased": is_piece_based,
                "doNotAskUser": do_not_ask,
                "pieceCount": piece_cnt,
                "detectedCount": detected_cnt,
                "averagePieceWeight": vol_info.get("averagePieceWeight"),
                "errorMargin": vol_info.get("errorMargin"),
                "errorRange": vol_info.get("errorRange"),
                "weightDisplay": weight_display,
                "coordinates": det.get("coordinates"),
                "compartmentSlot": det.get("compartmentSlot"),
                "estimatedWeight": est_weight,
                "estimatedVolume": safe_float(vol_info.get("volumeCm3")),
                "volumeCm3": safe_float(vol_info.get("volumeCm3")),
                "estimatedDepthMm": safe_float(vol_info.get("depthMm")),
                "areaCm2": safe_float(vol_info.get("areaCm2")),
                "foodAreaPixels": safe_float(vol_info.get("foodAreaPixels")),
                "pixelCoverage": safe_float(vol_info.get("pixelCoverage")),
                "densityGPerCm3": safe_float(vol_info.get("densityGperCm3")),
                "estimationMethod": vol_info.get("estimationMethod", "UNAVAILABLE"),
                "fallbackNotice": vol_info.get("fallbackNotice"),
                "mappedFoodItem": food_item_dict,
                "nutritionAvailable": item_nutri.get("nutritionAvailable", False),
                "nutritionSource": nutrition_source,
                "estimatedValuesUsed": item_nutri.get("isEstimated", False),
                "mappingRationale": mapping.get("rationale"),
                "calculatedNutrition": item_nutri,
                "calories": item_nutri.get("calories"),
                "protein": item_nutri.get("protein"),
                "carbs": item_nutri.get("carbs"),
                "fat": item_nutri.get("fat"),
                "fiber": item_nutri.get("fiber"),
                "segmentationMask": seg_match,
            }
            detailed_predictions.append(detailed_item)
            dish_inputs.append({
                "dishName": mapped_food_name,
                "weight": est_weight,
                "nutritionSource": nutrition_source,
            })
            dish_categories.append(mapping.get("dishCategory", "Dish"))

        try:
            tray_nutrition = NutritionService.calculate_tray_nutrition(dish_inputs)
            if not isinstance(tray_nutrition, dict):
                raise TypeError("Tray nutrition service returned an invalid response.")
        except Exception:
            logger.exception(
                "[SCAN] scanId=%s tray nutrition failed; keeping detected foods",
                scan_id,
            )
            tray_nutrition = {
                "calories": None,
                "protein": None,
                "carbs": None,
                "fat": None,
                "fiber": None,
                "nutritionAvailable": False,
                "estimatedValuesUsed": False,
                "nutritionSource": "unavailable",
                "items": [],
            }
        stage_timings["nutritionMs"] = (time.perf_counter() - nutrition_started) * 1000
        grouped_predictions = aggregate_fruit_predictions(detailed_predictions)
        logger.info(
            "[SCAN] scanId=%s Fruit aggregation completed groups=%s",
            scan_id,
            len(grouped_predictions),
        )
        logger.info(
            "[SCAN] requestId=%s NUTRITION_DONE nutritionMs=%.1f items=%s",
            scan_id,
            stage_timings["nutritionMs"],
            len(detailed_predictions),
        )

        depth_map_file = None
        try:
            upload_dir = Path(current_app.config.get("UPLOAD_FOLDER", "backend/uploads"))
            depth_map_file = depth_engine.save_depth_map(
                depth_result,
                upload_dir / "depth_maps" / f"{scan_id}.npz",
            )
            stored_depth_map_path = (
                str(Path(depth_map_file).relative_to(upload_dir))
                if depth_map_file else None
            )
            db.session.add(PortionScan(
                id=scan_id,
                user_id=user_id,
                meal_type=meal_type,
                day_of_week=day_of_week,
                image_width=depth_result.get("imageWidth"),
                image_height=depth_result.get("imageHeight"),
                tray_length_cm=portion_settings["trayLengthCm"],
                tray_width_cm=portion_settings["trayWidthCm"],
                tray_depth_cm=portion_settings["trayDepthCm"],
                tray_bounds=json.dumps(depth_result.get("trayBounds")),
                depth_model_id=depth_result.get("modelId"),
                depth_map_unit=depth_result.get("depthMapUnit"),
                depth_model_available=bool(depth_result.get("modelAvailable")),
                depth_confidence=depth_result.get("depthConfidence"),
                depth_map_path=stored_depth_map_path,
                fallback_reason=depth_result.get("fallbackReason"),
            ))
            for prediction in detailed_predictions:
                nutrition = prediction.get("calculatedNutrition") or {}
                db.session.add(PortionScanItem(
                    scan_id=scan_id,
                    box_id=prediction.get("boxId"),
                    detected_label=prediction.get("detectedLabel"),
                    food_name=prediction.get("mappedDish"),
                    menu_item_id=prediction.get("menuItemId"),
                    density_g_per_cm3=prediction.get("densityGPerCm3"),
                    area_cm2=prediction.get("areaCm2"),
                    estimated_volume_cm3=prediction.get("estimatedVolume"),
                    estimated_weight_g=prediction.get("estimatedWeight"),
                    portion_confidence=prediction.get("portionConfidence"),
                    depth_confidence=prediction.get("depthConfidence"),
                    detector_confidence=prediction.get("detectorConfidence"),
                    calories=nutrition.get("calories"),
                    protein=nutrition.get("protein"),
                    carbs=nutrition.get("carbs"),
                    fat=nutrition.get("fat"),
                    fiber=nutrition.get("fiber"),
                    bounding_box=json.dumps(prediction.get("coordinates")),
                ))
            db.session.commit()
        except Exception:
            db.session.rollback()
            if depth_map_file:
                try:
                    Path(depth_map_file).unlink(missing_ok=True)
                except OSError:
                    logger.exception("Could not remove unreferenced depth-map artifact.")
            logger.exception("Could not persist portion scan measurements.")
            log_scan_failure("portion scan persistence", "portion_scan_save_failed")
            return error_response("Unable to store scan measurements.", 500)

        # =========================================================
        # STAGE 7 & 8: USER HEALTH, MEAL SCORE & RECOMMENDATIONS
        # =========================================================
        recommendations = []
        meal_score_eval = None

        mapped_dishes = list(dict.fromkeys(
            p["mappedDish"] for p in grouped_predictions if p.get("mappedDish")
        ))

        profile = None
        if user_id:
            from services.user_profile_service import UserProfileService
            try:
                profile = UserProfileService.get_or_create_profile(user_id)
            except Exception:
                db.session.rollback()
                logger.exception(
                    "[SCAN] scanId=%s could not load user profile; personalized scoring skipped",
                    scan_id,
                )

        if (
            profile
            and profile.onboarding_complete
            and tray_nutrition.get("nutritionAvailable", False)
        ):
            from services.health_score_engine import HealthScoreEngine
            try:
                meal_score_eval = HealthScoreEngine.evaluate_meal_score(
                    meal_macros=tray_nutrition,
                    profile=profile,
                    meal_type=meal_type,
                    dish_categories=dish_categories,
                )
            except Exception:
                logger.exception(
                    "[SCAN] scanId=%s meal score unavailable; preserving food results",
                    scan_id,
                )
            try:
                recommendations = RecommendationService.generate_recommendations(
                    user_id=user_id,
                    current_meal_macros=tray_nutrition,
                    persist=True,
                )
            except Exception:
                db.session.rollback()
                logger.exception(
                    "[SCAN] scanId=%s recommendations unavailable; preserving food results",
                    scan_id,
                )

        if user_id and save_to_history:
            try:
                confidence_values = [
                    value for value in (
                        safe_float(item.get("confidence"))
                        for item in detailed_predictions
                    )
                    if value is not None
                ]
                meal_record = MealHistory(
                    user_id=user_id,
                    meal_type=meal_type,
                    image_url=image_url,
                    notes=f"AI Detected {len(grouped_predictions)} dishes on {day_of_week} {meal_type} tray.",
                    total_calories=tray_nutrition.get("calories"),
                    total_protein=tray_nutrition.get("protein"),
                    total_carbs=tray_nutrition.get("carbs"),
                    total_fat=tray_nutrition.get("fat"),
                    total_fiber=tray_nutrition.get("fiber"),
                    ai_confidence=(
                        sum(confidence_values) / len(confidence_values)
                        if confidence_values else None
                    ),
                    meal_score=meal_score_eval.get("score") if meal_score_eval else None,
                    tray_type="IIM_SAMBALPUR_STANDARD_5_SLOT",
                    detection_raw=json.dumps({
                        "foods": mapped_dishes,
                        "trayNutrition": tray_nutrition,
                        "mealScore": meal_score_eval,
                    }),
                )
                db.session.add(meal_record)
                db.session.flush()

                for prediction in grouped_predictions:
                    nutrition = prediction.get("calculatedNutrition") or {}
                    db.session.add(DetectedMeal(
                        meal_history_id=meal_record.id,
                        food_item_id=nutrition.get("foodItemId"),
                        menu_item_id=prediction.get("menuItemId"),
                        generic_class=prediction.get("genericClass"),
                        food_name=prediction.get("mappedDish") or "Food",
                        estimated_weight=prediction.get("estimatedWeight"),
                        confidence=safe_float(prediction.get("confidence")),
                        user_confirmed=user_confirmed,
                        nutrition_source=prediction.get("nutritionSource"),
                        is_count_based=bool(prediction.get("isCountBased") or prediction.get("quantity")),
                        piece_count=prediction.get("pieceCount") or prediction.get("quantity"),
                        calories=nutrition.get("calories"),
                        protein=nutrition.get("protein"),
                        carbs=nutrition.get("carbs"),
                        fat=nutrition.get("fat"),
                        fiber=nutrition.get("fiber"),
                        depth_mm=prediction.get("estimatedDepthMm"),
                        area_cm2=prediction.get("areaCm2"),
                        estimated_volume_cm3=prediction.get("estimatedVolume"),
                        portion_confidence=prediction.get("portionConfidence"),
                        depth_confidence=prediction.get("depthConfidence"),
                        detector_confidence=prediction.get("detectorConfidence"),
                        bounding_box=json.dumps(prediction.get("coordinates")),
                        mask_data=json.dumps(prediction.get("segmentationMask")),
                    ))
                db.session.commit()
            except Exception:
                db.session.rollback()
                logger.exception("[SCAN] scanId=%s could not save meal history", scan_id)
                log_scan_failure("meal history persistence", "meal_history_save_failed")
                return error_response("Unable to save meal history.", 500)

        # =========================================================
        # RESPONSE COMPLIANCE
        # =========================================================
        current_stage = "response serialization"
        serialization_started = time.perf_counter()
        response_build_started = time.perf_counter()
        formatted_detections = [
            {
                "detectedClass": det.get("detectedClass") or det.get("foodClass"),
                "foodClass": det.get("foodClass"),
                "mappedDish": mapped_foods_meta.get(det["boxId"], {}).get("mappedDish", det.get("foodClass")),
                "confidence": det.get("confidence"),
                "confidencePercentage": det.get("confidencePercentage"),
                "boundingBox": det.get("coordinates") or det.get("boundingBox"),
                "coordinates": det.get("coordinates"),
                "compartmentSlot": det.get("compartmentSlot"),
                "boxId": det.get("boxId"),
            }
            for det in raw_detections
        ]

        try:
            menu_context_available = bool(MenuMatchingService.get_active_menu())
        except Exception:
            logger.exception(
                "[SCAN] scanId=%s active menu status unavailable",
                scan_id,
            )
            menu_context_available = False
        fallback_notice = next(
            (item.get("fallbackNotice") for item in volume_items if item.get("fallbackNotice")),
            None,
        )
        fallback_reason = depth_result.get("fallbackReason") or next(
            (item.get("fallbackReason") for item in volume_items if item.get("fallbackReason")),
            None,
        )
        if fallback_reason == "depth_estimation_not_required":
            fallback_notice = "Depth estimation skipped for non-rice foods. Area-based portion estimation used."
        elif fallback_reason == "depth_estimation_timeout":
            fallback_notice = "Advanced estimation timeout. Using area-based portion estimation."
        elif not fallback_notice and not depth_result.get("modelAvailable"):
            fallback_notice = "Depth model unavailable. Using fallback portion estimation."
        response_payload = {
            "success": True,
            # Requested Output Contract: Detected Class, Confidence, Bounding Box
            "detections": formatted_detections,
            "foods": mapped_dishes,
            "imageUrl": image_url,
            # Complete multi-engine ecosystem data:
            "mealType": meal_type,
            "dayOfWeek": day_of_week,
            "menuContextAvailable": menu_context_available,
            "menuNotice": None if menu_context_available else (
                "No active menu found. Using generic food recognition."
            ),
            "totalNutrition": tray_nutrition,
            "detailedPredictions": grouped_predictions,
            "segmentation": segmented_items,
            "depthProfile": depth_items,
            "volumeEstimates": volume_items,
            "portionScanId": scan_id,
            "portionEstimation": {
                "depthModelAvailable": bool(depth_result.get("modelAvailable")),
                "depthModelId": depth_result.get("modelId"),
                "depthConfidence": depth_result.get("depthConfidence"),
                "fallbackReason": fallback_reason,
                "fallbackNotice": fallback_notice or (
                    "Depth model unavailable. Using fallback portion estimation."
                    if not depth_result.get("modelAvailable") else None
                ),
                "trayBoundaryConfidence": depth_result.get("trayBoundaryConfidence", 0.0),
                "trayBoundaryRefined": bool(depth_result.get("trayBounds")),
            },
            "recommendations": recommendations,
            "mealScore": meal_score_eval,
            "pipeline": {
                "detector": detection_result.get("pipeline", "YOLO-HealthMate-V1 (best.pt)"),
                "modelStatus": detection_result.get("modelStatus", "LOADED_BEST_PT"),
                "classesCount": getattr(yolo_engine, "classes_count", 69),
                "inferenceTimeMs": detection_result.get("inferenceTimeMs", 0),
                "menuIntelligence": "IIM-Sambalpur-Mess-Aware",
                "segmentor": "Compartment-Polygon-Masking",
                "depthEstimator": "Monocular-Depth-Calibration",
                "volumeEstimator": "IIM-Sambalpur-Standard-5-Slot",
                "status": "COMPLETED",
            },
        }
        if debug_mode and is_admin:
            response_payload["debugDepthMapOverlay"] = depth_engine.render_debug_overlay(
                image_path,
                depth_result,
                raw_detections,
            )

        auto_feedback = None
        if user_confirmed:
            auto_feedback = _capture_feedback_sample(
                image_path=image_path,
                image_url=image_url,
                meal_type=meal_type,
                day_of_week=day_of_week,
                detections=formatted_detections,
                mapped_dishes=mapped_dishes,
                user_id=user_id,
            )
        if auto_feedback is not None:
            response_payload["feedbackSampleId"] = auto_feedback.id
            response_payload["feedbackCaptured"] = True

        stage_timings["responseBuildMs"] = (
            time.perf_counter() - response_build_started
        ) * 1000
        stage_timings["totalMs"] = (time.perf_counter() - scan_started) * 1000
        if debug_mode:
            response_payload["timings"] = {
                name: safe_round(duration, 1)
                for name, duration in stage_timings.items()
            }

        response = jsonify(_json_safe(response_payload))
        serialization_ms = (time.perf_counter() - serialization_started) * 1000
        total_ms = (time.perf_counter() - scan_started) * 1000
        logger.info(
            "[SCAN] requestId=%s responseBuildMs=%.1f responseSerializationMs=%.1f",
            scan_id,
            stage_timings["responseBuildMs"],
            serialization_ms,
        )
        logger.info(
            "[SCAN] requestId=%s imageDecodeMs=%.1f yoloMs=%.1f depthMs=%.1f menuMatchingMs=%.1f nutritionMs=%.1f responseBuildMs=%.1f totalMs=%.1f",
            scan_id,
            stage_timings["imageDecodeMs"],
            stage_timings["yoloMs"],
            stage_timings["depthMs"],
            stage_timings["menuMatchingMs"],
            stage_timings["nutritionMs"],
            stage_timings["responseBuildMs"],
            total_ms,
        )
        logger.info("[SCAN] requestId=%s RESPONSE_SENT totalMs=%.1f", scan_id, total_ms)
        return response, 200

    except Exception as exc:
        db.session.rollback()
        logger.exception(
            "Detection pipeline failed; requestId=%s stage=%s elapsedMs=%.1f",
            scan_id,
            current_stage,
            (time.perf_counter() - scan_started) * 1000,
        )
        logger.error(
            "[SCAN] requestId=%s SCAN_FAILED imageDecodeMs=%.1f yoloMs=%.1f depthMs=%.1f menuMatchingMs=%.1f nutritionMs=%.1f responseBuildMs=%.1f totalMs=%.1f",
            scan_id,
            stage_timings["imageDecodeMs"],
            stage_timings["yoloMs"],
            stage_timings["depthMs"],
            stage_timings["menuMatchingMs"],
            stage_timings["nutritionMs"],
            stage_timings["responseBuildMs"],
            (time.perf_counter() - scan_started) * 1000,
        )
        return error_response(
            "Food scan could not be completed.",
            500,
            code="SCAN_FAILED",
            requestId=scan_id,
        )
