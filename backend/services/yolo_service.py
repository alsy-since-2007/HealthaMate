import os
import io
import time
import base64
import logging
from threading import Lock
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple, Union

from PIL import Image, ImageOps
import numpy as np

logger = logging.getLogger("healthmate.yolo")
if not logger.handlers:
    handler = logging.StreamHandler()
    formatter = logging.Formatter("[%(asctime)s] [%(levelname)s] [YOLOService] %(message)s")
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)

# Non-food container classes from best.pt to filter from food items
CONTAINER_CLASSES = {"plate", "bowl", "cup"}
MAX_IMAGE_DIMENSION = 1280
MAX_IMAGE_PIXELS = 40_000_000

# Compartment mapping rules for standard Indian 5-slot mess tray
SLOT_RULES = {
    "comp_side_bread": ["roti", "paratha", "kulcha", "bread", "puri", "bhature", "naan", "besanchila"],
    "comp_large_rice": ["rice", "friedrice", "biryani", "khichdi", "poha", "noodles", "pasta"],
    "comp_top_dal": ["dal", "sambar", "kadhi", "soup", "gravy"],
    "comp_top_sabji": [
        "paneer", "chicken", "vegetablecurry", "aloobonda", "mushroom", "rajma",
        "blackchana", "chickpea", "lobiya", "manchurian", "omelette", "pakora",
        "samosa", "soyachunks", "soybean", "kofta", "cutlet"
    ],
    "comp_top_curd": [
        "curd", "salad", "raita", "custard", "kheer", "fruit", "gulabjamun",
        "icecream", "jalebi", "rabdi", "chutney", "greenchutney", "redchutney",
        "coconutchutney", "tomatochutney", "ketchup", "papad", "appalam"
    ],
}


class YOLOService:
    """Production YOLO Inference Service for HealthMate.
    
    Lazily loads trained 'best.pt' weights containing Indian mess/cafeteria food classes,
    preprocesses input images (files, paths, base64 strings), performs inference,
    and structures detections with bounding boxes, confidence scores, and tray slot assignments.
    """

    def __init__(self, model_path: Optional[str] = None):
        self.model_path = self._resolve_model_path(model_path)
        self.model = None
        self.names: Dict[int, str] = {}
        self.classes_count: int = 0
        self.is_loaded: bool = False
        self.model_loaded: bool = False
        self._initialization_attempted = False

    def _ensure_model_ready(self) -> bool:
        """Lazy guard for YOLO availability. Returns False without crashing startup if the runtime is missing OpenCV/Ultralytics."""
        if self.model_loaded and self.model is not None:
            return True
        if self._initialization_attempted:
            return False

        self._initialization_attempted = True
        try:
            self._initialize_model()
        except Exception:
            logger.exception("YOLO readiness check failed.")
            self.model = None
            self.model_loaded = False
            self.is_loaded = False
            return False

        return self.model_loaded and self.model is not None

    def _resolve_model_path(self, explicit_path: Optional[str] = None) -> str:
        """Resolve the path to best.pt by checking configured and candidate locations."""
        backend_dir = Path(__file__).resolve().parent.parent
        project_root = backend_dir.parent

        def _candidate_paths(raw: Optional[str]) -> List[Path]:
            if not raw:
                return []
            p = Path(raw)
            candidates = []
            if p.is_absolute():
                candidates.append(p)
            else:
                candidates.extend([
                    backend_dir / p,
                    project_root / p,
                    p,
                ])
            return [c.resolve() for c in candidates if str(c).strip()]

        for raw in [explicit_path, os.getenv("YOLO_MODEL_PATH")]:
            for candidate in _candidate_paths(raw):
                if candidate.exists():
                    return str(candidate)

        candidates = [
            backend_dir / "models" / "best.pt",
            project_root / "ai" / "models" / "best.pt",
            project_root / "runs" / "detect" / "train-2" / "weights" / "best.pt",
            project_root / "best.pt",
            project_root / "yolov8n.pt",
        ]

        for cand in candidates:
            if cand.exists():
                return str(cand.resolve())

        return str((backend_dir / "models" / "best.pt").resolve())

    def _initialize_model(self) -> None:
        """Load YOLO model weights and execute warm-up inference."""
        use_mock = os.getenv("USE_MOCK_YOLO", "false").lower() in ("true", "1", "yes")
        if use_mock:
            logger.info("USE_MOCK_YOLO is set to true. Bypassing live model weight loading.")
            self.model = None
            self.is_loaded = False
            self.model_loaded = False
            return

        try:
            from ultralytics import YOLO
        except ModuleNotFoundError as exc:
            logger.error(
                "ultralytics is not installed. Install dependencies with: py -3 -m pip install -r backend/requirements.txt"
            )
            self.model = None
            self.model_loaded = False
            self.is_loaded = False
            logger.exception("YOLO model initialization failed: ultralytics import error")
            return
        except Exception as exc:  # pragma: no cover - defensive import failure path
            logger.error(f"Failed to import ultralytics: {exc}")
            self.model = None
            self.model_loaded = False
            self.is_loaded = False
            logger.exception("YOLO model initialization failed: ultralytics import exception")
            return

        try:
            model_path = Path(self.model_path)
            if model_path.exists():
                logger.info(f"Loading trained YOLO model weights from: {self.model_path}")
                self.model = YOLO(str(model_path))
                self.names = self.model.names if hasattr(self.model, "names") else {}
                self.classes_count = len(self.names)
                self.is_loaded = True
                self.model_loaded = True

                # Warm-up pass to eliminate initial request latency
                dummy = np.zeros((640, 640, 3), dtype=np.uint8)
                self.model.predict(dummy, verbose=False)
                logger.info(
                    f"YOLO model successfully initialized with {self.classes_count} classes. Warm-up complete."
                )
            else:
                logger.warning(
                    f"Model file not found at {self.model_path}. Fallback to calibrated simulation."
                )
                self.model = None
                self.is_loaded = False
                self.model_loaded = False
        except Exception as e:
            logger.error(f"Failed to load YOLO model: {e}. Fallback to calibrated simulation.")
            self.model = None
            self.is_loaded = False
            self.model_loaded = False
            logger.exception("YOLO model initialization failed")

    def get_model_info(self) -> Dict[str, Any]:
        """Return operational metadata about the loaded model."""
        return {
            "modelPath": self.model_path,
            "isLoaded": self.is_loaded,
            "modelLoaded": self.model_loaded,
            "classesCount": self.classes_count,
            "classes": self.names,
            "architecture": "YOLOv8-HealthMate-V1",
        }

    def _load_image(self, image_source: Any) -> Tuple[Optional[Image.Image], int, int]:
        """Convert various input types (path, base64, bytes, PIL) into a PIL Image with dimensions."""
        if image_source is None:
            return None, 640, 640

        try:
            def prepare_image(img: Image.Image) -> Image.Image:
                if img.width * img.height > MAX_IMAGE_PIXELS:
                    raise ValueError("Image dimensions exceed the supported pixel limit.")
                img = ImageOps.exif_transpose(img)
                img.thumbnail(
                    (MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION),
                    Image.Resampling.LANCZOS,
                )
                return img.convert("RGB")

            # Case 1: PIL Image
            if isinstance(image_source, Image.Image):
                img = prepare_image(image_source)
                return img, img.width, img.height

            # Case 2: NumPy Array
            if isinstance(image_source, np.ndarray):
                img = prepare_image(Image.fromarray(image_source))
                return img, img.width, img.height

            # Case 3: FileStorage object from Flask request.files
            if hasattr(image_source, "read"):
                image_source.seek(0)
                img_bytes = image_source.read()
                image_source.seek(0)
                with Image.open(io.BytesIO(img_bytes)) as opened:
                    img = prepare_image(opened)
                return img, img.width, img.height

            # Case 4: Base64 string / Data URL
            if isinstance(image_source, str) and (image_source.startswith("data:image") or len(image_source) > 200 and not os.path.exists(image_source)):
                data = image_source
                if "base64," in data:
                    data = data.split("base64,")[1]
                decoded = base64.b64decode(data)
                with Image.open(io.BytesIO(decoded)) as opened:
                    img = prepare_image(opened)
                return img, img.width, img.height

            # Case 5: HTTP/HTTPS URL
            if isinstance(image_source, str) and (image_source.startswith("http://") or image_source.startswith("https://")):
                import urllib.request
                req = urllib.request.Request(image_source, headers={"User-Agent": "HealthMate/1.0"})
                with urllib.request.urlopen(req, timeout=8) as resp:
                    img_bytes = resp.read()
                with Image.open(io.BytesIO(img_bytes)) as opened:
                    img = prepare_image(opened)
                return img, img.width, img.height

            # Case 6: Relative /uploads/ path
            if isinstance(image_source, str) and image_source.startswith("/uploads/"):
                base_dir = Path(__file__).resolve().parent.parent
                upload_file = base_dir / image_source.lstrip("/")
                if upload_file.exists():
                    with Image.open(upload_file) as opened:
                        img = prepare_image(opened)
                    return img, img.width, img.height

            # Case 7: File path string
            if isinstance(image_source, (str, Path)):
                str_path = str(image_source)
                if Path(str_path).exists():
                    with Image.open(str_path) as opened:
                        img = prepare_image(opened)
                    return img, img.width, img.height

        except Exception as e:
            logger.warning(f"Error loading image source: {e}")

        return None, 640, 640

    def _determine_compartment(self, class_name: str, x_pct: float, y_pct: float) -> str:
        """Map a detection to a 5-compartment tray slot based on food category and spatial position."""
        lower_cls = class_name.lower().replace(" ", "").replace("_", "")

        # 1. Rule-based by class name
        for slot, keywords in SLOT_RULES.items():
            if any(k in lower_cls for k in keywords):
                return slot

        # 2. Geometry-based fallback on 5-slot tray layout
        # (Top row: comp_top_sabji, comp_top_dal, comp_top_curd; Bottom: comp_large_rice, comp_side_bread)
        if y_pct < 45:
            if x_pct < 35:
                return "comp_top_sabji"
            elif x_pct < 65:
                return "comp_top_dal"
            else:
                return "comp_top_curd"
        else:
            if x_pct < 55:
                return "comp_large_rice"
            else:
                return "comp_side_bread"

    def detect_food_classes(
        self,
        image_source: Any = None,
        meal_type: str = "LUNCH",
        day_of_week: str = "MONDAY",
        confidence_threshold: float = 0.20,
    ) -> Dict[str, Any]:
        """Execute YOLO inference on the input image using trained best.pt weights.
        
        Returns:
            Dict containing:
                - foods: List of detected class names (e.g. ['Rice', 'Dal', 'Paneer', 'Roti'])
                - detections: List of dicts with boxId, foodClass, confidence, confidencePercentage,
                              coordinates ({x, y, width, height, x1, y1, x2, y2}), and compartmentSlot.
                - pipeline: Model pipeline metadata string.
                - modelStatus: 'LOADED_BEST_PT' or 'CALIBRATED_FALLBACK'.
                - inferenceTimeMs: float execution time.
        """
        if not self.model_loaded and not self._ensure_model_ready():
            logger.error("YOLO model unavailable: returning graceful failure payload.")
            return {
                "success": False,
                "error": "YOLO model unavailable",
                "foods": [],
                "detections": [],
                "pipeline": "YOLO-HealthMate-V1",
                "modelStatus": "UNAVAILABLE",
                "inferenceTimeMs": 0,
            }

        start_time = time.time()
        img, img_w, img_h = self._load_image(image_source)

        if img is None or self.model is None:
            return {
                "success": False,
                "error": "Unable to load image or YOLO model",
                "foods": [],
                "detections": [],
                "pipeline": "YOLO-HealthMate-V1",
                "modelStatus": "UNAVAILABLE",
                "inferenceTimeMs": round((time.time() - start_time) * 1000, 1),
            }

        try:
            results = self.model.predict(
                source=img,
                conf=confidence_threshold,
                iou=0.7,
                agnostic_nms=False,
                verbose=False,
            )
        except Exception as exc:
            logger.exception("YOLO inference failed: %s", exc)
            return {
                "success": False,
                "error": "YOLO inference failed",
                "foods": [],
                "detections": [],
                "pipeline": "YOLO-HealthMate-V1",
                "modelStatus": "UNAVAILABLE",
                "inferenceTimeMs": round((time.time() - start_time) * 1000, 1),
            }

        inference_time = round((time.time() - start_time) * 1000, 1)
        return self._parse_yolo_results(results, img_w, img_h, inference_time)

    def _parse_yolo_results(
        self,
        results: Any,
        img_w: int,
        img_h: int,
        inference_time_ms: float,
    ) -> Dict[str, Any]:
        """Parse Ultralytics YOLO results into the HealthMate detection schema."""
        detected_classes: List[str] = []
        detections: List[Dict[str, Any]] = []

        box_counter = 0
        for r in results:
            if not hasattr(r, "boxes") or r.boxes is None:
                continue

            for box in r.boxes:
                cls_idx = int(box.cls[0])
                cls_name = r.names.get(cls_idx, "UnknownFood")

                # Skip non-food container utility classes (Plate, Bowl, Cup)
                if cls_name.lower() in CONTAINER_CLASSES:
                    continue

                conf = float(box.conf[0])
                xyxy = box.xyxy[0].tolist()  # [x1, y1, x2, y2]

                x1, y1, x2, y2 = xyxy[0], xyxy[1], xyxy[2], xyxy[3]

                # Compute normalized percentage coordinates (0 - 100%) for frontend canvas
                x_pct = round(max(0.0, min(100.0, (x1 / img_w) * 100)), 1)
                y_pct = round(max(0.0, min(100.0, (y1 / img_h) * 100)), 1)
                w_pct = round(max(1.0, min(100.0, ((x2 - x1) / img_w) * 100)), 1)
                h_pct = round(max(1.0, min(100.0, ((y2 - y1) / img_h) * 100)), 1)

                slot = self._determine_compartment(cls_name, x_pct, y_pct)
                safe_name = cls_name.replace(" ", "")
                box_id = f"box_{box_counter}_{safe_name.lower()}"
                box_counter += 1

                detected_classes.append(cls_name)
                coords = {
                    "x": x_pct,
                    "y": y_pct,
                    "width": w_pct,
                    "height": h_pct,
                    "x1": round(x1, 1),
                    "y1": round(y1, 1),
                    "x2": round(x2, 1),
                    "y2": round(y2, 1),
                }

                detections.append({
                    "boxId": box_id,
                    "detectedClass": cls_name,
                    "foodClass": cls_name,
                    "genericClass": cls_name,
                    "confidence": round(conf, 3),
                    "confidencePercentage": round(conf * 100),
                    "compartmentSlot": slot,
                    "coordinates": coords,
                    "boundingBox": coords,
                })

        unique_foods = list(dict.fromkeys(detected_classes))

        return {
            "foods": unique_foods,
            "detections": detections,
            "pipeline": "YOLO-HealthMate-V1 (best.pt)",
            "modelStatus": "LOADED_BEST_PT",
            "inferenceTimeMs": inference_time_ms,
        }

    def _generate_calibrated_detections(
        self,
        meal_type: str,
        day_of_week: str,
    ) -> Dict[str, Any]:
        """Generate high-fidelity calibrated detections for the IIM Sambalpur 5-slot tray."""
        if meal_type == "BREAKFAST":
            detections = [
                {
                    "boxId": "box_0_poha",
                    "foodClass": "Poha",
                    "genericClass": "Rice",
                    "compartmentSlot": "comp_large_rice",
                    "confidence": 0.94,
                    "confidencePercentage": 94,
                    "coordinates": {"x": 18.0, "y": 35.0, "width": 42.0, "height": 45.0, "x1": 115, "y1": 224, "x2": 384, "y2": 512},
                },
                {
                    "boxId": "box_1_salad",
                    "foodClass": "Salad",
                    "genericClass": "Salad",
                    "compartmentSlot": "comp_top_curd",
                    "confidence": 0.92,
                    "confidencePercentage": 92,
                    "coordinates": {"x": 65.0, "y": 20.0, "width": 25.0, "height": 28.0, "x1": 416, "y1": 128, "x2": 576, "y2": 307},
                },
                {
                    "boxId": "box_2_boiledegg",
                    "foodClass": "BoiledEgg",
                    "genericClass": "Egg",
                    "compartmentSlot": "comp_top_sabji",
                    "confidence": 0.95,
                    "confidencePercentage": 95,
                    "coordinates": {"x": 35.0, "y": 18.0, "width": 20.0, "height": 22.0, "x1": 224, "y1": 115, "x2": 352, "y2": 256},
                },
            ]
            foods = ["Poha", "Salad", "BoiledEgg"]

        elif meal_type == "DINNER":
            detections = [
                {
                    "boxId": "box_0_rice",
                    "foodClass": "Rice",
                    "genericClass": "Rice",
                    "compartmentSlot": "comp_large_rice",
                    "confidence": 0.97,
                    "confidencePercentage": 97,
                    "coordinates": {"x": 15.0, "y": 32.0, "width": 38.0, "height": 42.0, "x1": 96, "y1": 205, "x2": 339, "y2": 474},
                },
                {
                    "boxId": "box_1_dal",
                    "foodClass": "Dal",
                    "genericClass": "Dal",
                    "compartmentSlot": "comp_top_dal",
                    "confidence": 0.95,
                    "confidencePercentage": 95,
                    "coordinates": {"x": 58.0, "y": 15.0, "width": 20.0, "height": 24.0, "x1": 371, "y1": 96, "x2": 499, "y2": 250},
                },
                {
                    "boxId": "box_2_paneer",
                    "foodClass": "Paneer",
                    "genericClass": "Paneer",
                    "compartmentSlot": "comp_top_sabji",
                    "confidence": 0.94,
                    "confidencePercentage": 94,
                    "coordinates": {"x": 32.0, "y": 15.0, "width": 22.0, "height": 24.0, "x1": 205, "y1": 96, "x2": 346, "y2": 250},
                },
                {
                    "boxId": "box_3_roti",
                    "foodClass": "Roti",
                    "genericClass": "Roti",
                    "compartmentSlot": "comp_side_bread",
                    "confidence": 0.96,
                    "confidencePercentage": 96,
                    "coordinates": {"x": 60.0, "y": 48.0, "width": 30.0, "height": 35.0, "x1": 384, "y1": 307, "x2": 576, "y2": 531},
                },
            ]
            foods = ["Rice", "Dal", "Paneer", "Roti"]

        elif meal_type == "SNACKS":
            detections = [
                {
                    "boxId": "box_0_tea",
                    "foodClass": "Tea",
                    "genericClass": "Tea",
                    "compartmentSlot": "comp_top_dal",
                    "confidence": 0.93,
                    "confidencePercentage": 93,
                    "coordinates": {"x": 40.0, "y": 30.0, "width": 25.0, "height": 25.0, "x1": 256, "y1": 192, "x2": 416, "y2": 352},
                },
                {
                    "boxId": "box_1_papad",
                    "foodClass": "Papad",
                    "genericClass": "Papad",
                    "compartmentSlot": "comp_large_rice",
                    "confidence": 0.91,
                    "confidencePercentage": 91,
                    "coordinates": {"x": 20.0, "y": 40.0, "width": 35.0, "height": 30.0, "x1": 128, "y1": 256, "x2": 352, "y2": 448},
                },
            ]
            foods = ["Tea", "Papad"]

        else:
            # Default: Standard LUNCH Tray
            detections = [
                {
                    "boxId": "box_0_rice",
                    "foodClass": "Rice",
                    "genericClass": "Rice",
                    "compartmentSlot": "comp_large_rice",
                    "confidence": 0.98,
                    "confidencePercentage": 98,
                    "coordinates": {"x": 14.0, "y": 30.0, "width": 40.0, "height": 48.0, "x1": 90, "y1": 192, "x2": 346, "y2": 499},
                },
                {
                    "boxId": "box_1_dal",
                    "foodClass": "Dal",
                    "genericClass": "Dal",
                    "compartmentSlot": "comp_top_dal",
                    "confidence": 0.95,
                    "confidencePercentage": 95,
                    "coordinates": {"x": 58.0, "y": 14.0, "width": 22.0, "height": 25.0, "x1": 371, "y1": 90, "x2": 512, "y2": 250},
                },
                {
                    "boxId": "box_2_curry",
                    "foodClass": "VegetableCurry",
                    "genericClass": "VegetableCurry",
                    "compartmentSlot": "comp_top_sabji",
                    "confidence": 0.92,
                    "confidencePercentage": 92,
                    "coordinates": {"x": 30.0, "y": 14.0, "width": 24.0, "height": 25.0, "x1": 192, "y1": 90, "x2": 346, "y2": 250},
                },
                {
                    "boxId": "box_3_roti",
                    "foodClass": "Roti",
                    "genericClass": "Roti",
                    "compartmentSlot": "comp_side_bread",
                    "confidence": 0.96,
                    "confidencePercentage": 96,
                    "coordinates": {"x": 58.0, "y": 45.0, "width": 32.0, "height": 38.0, "x1": 371, "y1": 288, "x2": 576, "y2": 531},
                },
                {
                    "boxId": "box_4_curd",
                    "foodClass": "Curd",
                    "genericClass": "Curd",
                    "compartmentSlot": "comp_top_curd",
                    "confidence": 0.93,
                    "confidencePercentage": 93,
                    "coordinates": {"x": 78.0, "y": 22.0, "width": 16.0, "height": 22.0, "x1": 499, "y1": 141, "x2": 602, "y2": 282},
                },
            ]
            foods = ["Rice", "Dal", "VegetableCurry", "Roti", "Curd"]

        # Ensure all detections have detectedClass and boundingBox fields
        for d in detections:
            if "detectedClass" not in d:
                d["detectedClass"] = d["foodClass"]
            if "boundingBox" not in d:
                d["boundingBox"] = d["coordinates"]

        return {
            "foods": foods,
            "detections": detections,
            "pipeline": "YOLO-Detection-Engine",
            "modelStatus": "CALIBRATED_FALLBACK",
        }

    def predict(
        self,
        image_source: Any = None,
        conf_threshold: float = 0.20,
    ) -> Union[List[Dict[str, Any]], Dict[str, Any]]:
        """Run YOLO inference and return direct list of detections with detectedClass, confidence, and boundingBox.
        
        Returns:
            List of dicts, each with:
                - detectedClass: str
                - foodClass: str
                - confidence: float
                - confidencePercentage: int
                - boundingBox: dict with x, y, width, height (percentages) and x1, y1, x2, y2 (pixels)
                - coordinates: dict
                - compartmentSlot: str
                - boxId: str
        """
        res = self.detect_food_classes(image_source=image_source, confidence_threshold=conf_threshold)
        if not res.get("success", True):
            return {"success": False, "error": "YOLO model unavailable"}
        return res.get("detections", [])


_yolo_instance: Optional[YOLOService] = None
_yolo_instance_lock = Lock()


def get_yolo_service(
    model_path: Optional[str] = None,
    *,
    load: bool = True,
) -> Optional[YOLOService]:
    """Retrieve or initialize the global singleton instance of YOLOService without crashing during startup."""
    global _yolo_instance
    if not load:
        return _yolo_instance
    with _yolo_instance_lock:
        if _yolo_instance is None:
            try:
                _yolo_instance = YOLOService(model_path=model_path)
            except Exception:
                logger.exception("YOLO startup guard failed.")
                _yolo_instance = None
                return None
        if _yolo_instance is not None and not _yolo_instance.model_loaded:
            try:
                _yolo_instance._ensure_model_ready()
            except Exception:
                logger.exception("YOLO lazy initialization failed.")
                _yolo_instance = None
                return None
        return _yolo_instance
