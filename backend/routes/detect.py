import os
import json
import uuid
import base64
import logging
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
from services.yolo_service import YOLOService, get_yolo_service
from services.menu_matching_service import MenuMatchingService
from services.segmentation_service import SegmentationService
from services.depth_estimation_service import DepthEstimationService
from services.volume_estimation_service import VolumeEstimationService
from services.nutrition_service import NutritionService
from services.portion_calibration_service import get_portion_settings, save_portion_settings
from services.recommendation_service import RecommendationService
from services.feedback_dataset_service import persist_feedback_asset
from utils.auth_middleware import optional_jwt
from utils.numeric import safe_float, safe_round
from utils.response_helpers import api_response, error_response

detect_bp = Blueprint("detect", __name__, url_prefix="/detect")
logger = logging.getLogger(__name__)

# Initialize services lazily to avoid startup crashes when YOLO/OpenCV are unavailable.
yolo_engine = None
segmentation_engine = SegmentationService()
depth_engine = DepthEstimationService()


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
    except Exception as exc:
        if has_app_context():
            db.session.rollback()
        print(f"[Detect] Auto feedback capture notice: {exc}")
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
    image_path = None
    image_url = None
    meal_type = "LUNCH"
    day_of_week = None
    save_to_history = True
    user_confirmed = False
    debug_mode = False

    # 1. Parse Input (Multipart File vs JSON Payload)
    if request.is_json:
        body = request.get_json() or {}
        image_url = body.get("imageUrl") or body.get("image")
        meal_type = body.get("mealType", "LUNCH").upper()
        day_of_week = body.get("dayOfWeek")
        save_to_history = body.get("saveToHistory", True)
        user_confirmed = body.get("userConfirmed") is True
        debug_mode = body.get("debugMode") is True

        # Handle Base64 Data URL or raw base64 string
        if image_url and (image_url.startswith("data:image") or (len(image_url) > 200 and not os.path.exists(image_url) and not image_url.startswith("http"))):
            try:
                upload_dir = Path(current_app.config.get("UPLOAD_FOLDER", "backend/uploads"))
                upload_dir.mkdir(parents=True, exist_ok=True)
                header, encoded = image_url.split(",", 1) if "," in image_url else ("", image_url)
                ext = "png" if "image/png" in header else "jpg"
                filename = f"{uuid.uuid4().hex}.{ext}"
                dest = upload_dir / filename
                with open(dest, "wb") as f:
                    f.write(base64.b64decode(encoded))
                image_path = str(dest)
                image_url = f"/uploads/{filename}"
            except Exception as b64_err:
                print(f"[Detect] Base64 image decoding notice: {b64_err}")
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
            file.save(dest)
            image_path = str(dest)
            image_url = f"/uploads/{filename}"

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
        global yolo_engine
        yolo_engine = get_yolo_service()
        if yolo_engine is None:
            return jsonify({"success": False, "error": "YOLO model unavailable"}), 503

        # =========================================================
        # STAGE 1: FOOD DETECTION ENGINE (YOLO)
        # =========================================================
        detection_result = yolo_engine.detect_food_classes(
            image_source=image_path or image_url,
            meal_type=meal_type,
            day_of_week=day_of_week,
        )
        if not detection_result.get("success", True):
            return jsonify({
                "success": False,
                "error": detection_result.get("error", "Food detection failed"),
            }), 503
        generic_foods = detection_result["foods"]
        raw_detections = detection_result.get("detections", [])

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
        mapped_foods_meta = {}
        for det in raw_detections:
            g_class = det.get("detectedClass") or det.get("genericClass") or det.get("foodClass")
            mapping = MenuMatchingService.map_generic_to_dish(
                generic_class=g_class,
                day_of_week=day_of_week,
                meal_type=meal_type,
            )
            mapped_foods_meta[det["boxId"]] = mapping

        # =========================================================
        # STAGE 3: FOOD SEGMENTATION ENGINE
        # =========================================================
        segmented_items = segmentation_engine.segment_food_items(raw_detections)

        # =========================================================
        # STAGE 4: DEPTH ESTIMATION ENGINE
        # =========================================================
        portion_settings = get_portion_settings()
        depth_result = depth_engine.estimate_depth_map(
            image_source=image_path,
            tray_length_cm=portion_settings["trayLengthCm"],
            tray_width_cm=portion_settings["trayWidthCm"],
        )
        depth_items = depth_engine.measure_regions(
            raw_detections,
            depth_result,
            tray_length_cm=portion_settings["trayLengthCm"],
            tray_width_cm=portion_settings["trayWidthCm"],
            tray_depth_cm=portion_settings["trayDepthCm"],
        )

        # =========================================================
        # STAGE 5: VOLUME ESTIMATION ENGINE (with Confidence & Count Rules)
        # =========================================================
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
            metadata["detectorConfidence"] = float(
                det.get("confidence")
                if det.get("confidence") is not None
                else (det.get("confidencePercentage") or 0.0) / 100.0
            )
            food_metadata[det["boxId"]] = metadata
        volume_items = VolumeEstimationService.estimate_volumes_and_weights(
            segmented_items,
            depth_items,
            user_counts=user_counts,
            food_metadata=food_metadata,
            density_table=portion_settings["densities"],
            fallback_fill_ratio=portion_settings["fallbackFillRatio"],
            tray_depth_cm=portion_settings["trayDepthCm"],
        )
        vol_by_box = {v["boxId"]: v for v in volume_items}

        # =========================================================
        # STAGE 6: NUTRITION CALCULATION ENGINE
        # =========================================================
        detailed_predictions = []
        dish_inputs = []
        dish_categories = []

        for det in raw_detections:
            box_id = det["boxId"]
            mapping = mapped_foods_meta.get(box_id, {})
            vol_info = vol_by_box.get(box_id, {})

            mapped_food_name = mapping.get("mappedDish", det.get("foodClass"))
            est_weight = vol_info["estimatedWeight"]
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
            item_nutri = NutritionService.calculate_dish_nutrition(mapped_food_name, est_weight)
            nutrition_source = (
                "estimated"
                if item_nutri.get("isEstimated")
                else "menu_item"
                if mapping.get("menuMatchFound")
                else item_nutri.get("nutritionSource", "unavailable")
            )
            item_nutri["nutritionSource"] = nutrition_source
            food_item_dict = mapping.get("foodItem").to_dict() if mapping.get("foodItem") else None
            seg_match = next((s for s in segmented_items if s["boxId"] == box_id), None)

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
                "depthConfidence": vol_info["depthConfidence"],
                "portionConfidence": vol_info["portionConfidence"],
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
                "estimatedVolume": vol_info["volumeCm3"],
                "volumeCm3": vol_info["volumeCm3"],
                "estimatedDepthMm": vol_info["depthMm"],
                "areaCm2": vol_info["areaCm2"],
                "foodAreaPixels": vol_info["foodAreaPixels"],
                "pixelCoverage": vol_info["pixelCoverage"],
                "densityGPerCm3": vol_info["densityGperCm3"],
                "estimationMethod": vol_info["estimationMethod"],
                "fallbackNotice": vol_info["fallbackNotice"],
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

        tray_nutrition = NutritionService.calculate_tray_nutrition(dish_inputs)

        scan_id = str(uuid.uuid4())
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
            return error_response("Unable to store scan measurements.", 500)

        # =========================================================
        # STAGE 7 & 8: USER HEALTH, MEAL SCORE & RECOMMENDATIONS
        # =========================================================
        recommendations = []
        meal_score_eval = None

        mapped_dishes = list(dict.fromkeys([p["mappedDish"] for p in detailed_predictions]))

        if user_id and tray_nutrition.get("nutritionAvailable", False):
            from services.user_profile_service import UserProfileService
            from services.health_score_engine import HealthScoreEngine
            profile = UserProfileService.get_or_create_profile(user_id)

            meal_score_eval = HealthScoreEngine.evaluate_meal_score(
                meal_macros=tray_nutrition,
                profile=profile,
                meal_type=meal_type,
                dish_categories=dish_categories,
            )

            recommendations = RecommendationService.generate_recommendations(
                user_id=user_id,
                current_meal_macros=tray_nutrition,
                persist=True,
            )

            # Persist meal into MealHistory
            if save_to_history:
                try:
                    meal_record = MealHistory(
                        user_id=user_id,
                        meal_type=meal_type,
                        image_url=image_url,
                        notes=f"AI Detected {len(detailed_predictions)} dishes on {day_of_week} {meal_type} tray.",
                        total_calories=tray_nutrition["calories"],
                        total_protein=tray_nutrition["protein"],
                        total_carbs=tray_nutrition["carbs"],
                        total_fat=tray_nutrition["fat"],
                        total_fiber=tray_nutrition["fiber"],
                        ai_confidence=(
                            sum(float(item.get("confidence", 0)) for item in detailed_predictions)
                            / len(detailed_predictions)
                            if detailed_predictions else None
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

                    for p in detailed_predictions:
                        f_id = p["calculatedNutrition"].get("foodItemId")
                        det_meal = DetectedMeal(
                            meal_history_id=meal_record.id,
                            food_item_id=f_id,
                            menu_item_id=p.get("menuItemId"),
                            generic_class=p.get("genericClass"),
                            food_name=p.get("mappedDish"),
                            estimated_weight=p.get("estimatedWeight"),
                            confidence=p.get("confidence") if p.get("confidence") is not None else 0.0,
                            user_confirmed=user_confirmed,
                            nutrition_source=p.get("nutritionSource"),
                            is_count_based=p.get("isCountBased", False),
                            piece_count=p.get("pieceCount"),
                            calories=p["calculatedNutrition"]["calories"],
                            protein=p["calculatedNutrition"]["protein"],
                            carbs=p["calculatedNutrition"]["carbs"],
                            fat=p["calculatedNutrition"]["fat"],
                            fiber=p["calculatedNutrition"]["fiber"],
                            depth_mm=p.get("estimatedDepthMm"),
                            area_cm2=p.get("areaCm2"),
                            estimated_volume_cm3=p.get("estimatedVolume"),
                            portion_confidence=p.get("portionConfidence"),
                            depth_confidence=p.get("depthConfidence"),
                            detector_confidence=p.get("detectorConfidence"),
                            bounding_box=json.dumps(p.get("coordinates")),
                            mask_data=json.dumps(p.get("segmentationMask")),
                        )
                        db.session.add(det_meal)
                    db.session.commit()
                except Exception as log_err:
                    db.session.rollback()
                    print(f"[Detect] Meal log save notice: {log_err}")

        # =========================================================
        # RESPONSE COMPLIANCE
        # =========================================================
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

        menu_context_available = bool(MenuMatchingService.get_active_menu())
        fallback_notice = next(
            (item.get("fallbackNotice") for item in volume_items if item.get("fallbackNotice")),
            None,
        )
        fallback_reason = next(
            (item.get("fallbackReason") for item in volume_items if item.get("fallbackReason")),
            depth_result.get("fallbackReason"),
        )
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
            "detailedPredictions": detailed_predictions,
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

        return jsonify(response_payload), 200

    except Exception as exc:
        db.session.rollback()
        logger.exception("Detection pipeline failed")
        return error_response(f"AI Detection pipeline exception: {str(exc)}", 500)
