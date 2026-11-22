import base64
import io
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from utils.numeric import safe_round

logger = logging.getLogger(__name__)


class DepthEstimationService:
    """Lazy Depth Anything V2 inference and tray-calibrated region measurements."""

    def __init__(
        self,
        model_id: Optional[str] = None,
        local_files_only: Optional[bool] = None,
    ):
        self.model_id = model_id or os.getenv(
            "DEPTH_ANYTHING_MODEL_ID",
            "depth-anything/Depth-Anything-V2-Metric-Indoor-Small-hf",
        )
        self.local_files_only = (
            local_files_only
            if local_files_only is not None
            else os.getenv("DEPTH_ANYTHING_LOCAL_FILES_ONLY", "false").lower()
            in ("true", "1", "yes")
        )
        self._processor = None
        self._model = None
        self._torch = None
        self._load_error: Optional[str] = None

    def _ensure_model(self) -> bool:
        if self._model is not None and self._processor is not None:
            return True
        if self._load_error is not None:
            return False
        try:
            import torch
            from transformers import AutoImageProcessor, AutoModelForDepthEstimation

            self._torch = torch
            self._processor = AutoImageProcessor.from_pretrained(
                self.model_id,
                local_files_only=self.local_files_only,
            )
            self._model = AutoModelForDepthEstimation.from_pretrained(
                self.model_id,
                local_files_only=self.local_files_only,
            )
            self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
            self._model.to(self._device)
            self._model.eval()
            return True
        except Exception as exc:
            self._load_error = str(exc)
            logger.exception(
                "Depth Anything V2 model '%s' could not be loaded; area-only fallback will be used.",
                self.model_id,
            )
            return False

    @staticmethod
    def _open_image(image_source: Any) -> Optional[Image.Image]:
        if isinstance(image_source, Image.Image):
            return ImageOps.exif_transpose(image_source).convert("RGB")
        if isinstance(image_source, (str, Path)) and Path(image_source).is_file():
            with Image.open(image_source) as image:
                return ImageOps.exif_transpose(image).convert("RGB")
        if hasattr(image_source, "read"):
            position = image_source.tell() if hasattr(image_source, "tell") else None
            try:
                image = Image.open(image_source)
                return ImageOps.exif_transpose(image).convert("RGB")
            finally:
                if position is not None and hasattr(image_source, "seek"):
                    image_source.seek(position)
        return None

    @staticmethod
    def _detect_tray_bounds(
        image: Image.Image,
        tray_length_cm: float = 35.0,
        tray_width_cm: float = 25.0,
    ) -> Tuple[Optional[List[List[int]]], float]:
        try:
            import cv2

            image_array = np.asarray(image)
            gray = cv2.cvtColor(image_array, cv2.COLOR_RGB2GRAY)
            edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 45, 130)
            kernel = np.ones((5, 5), dtype=np.uint8)
            edges = cv2.dilate(edges, kernel, iterations=1)
            contours, _ = cv2.findContours(
                edges,
                cv2.RETR_EXTERNAL,
                cv2.CHAIN_APPROX_SIMPLE,
            )
            image_area = float(image.width * image.height)
            candidates = []
            for contour in contours:
                area = float(cv2.contourArea(contour))
                if area < image_area * 0.30 or area > image_area * 0.995:
                    continue
                perimeter = cv2.arcLength(contour, True)
                polygon = cv2.approxPolyDP(contour, 0.06 * perimeter, True)
                if len(polygon) != 4 or not cv2.isContourConvex(polygon):
                    continue
                rect_area = float(cv2.minAreaRect(contour)[1][0] * cv2.minAreaRect(contour)[1][1])
                if rect_area <= 0:
                    continue
                rectangularity = min(1.0, area / rect_area)
                x, y, width, height = cv2.boundingRect(contour)
                if width < image.width * 0.4 or height < image.height * 0.4:
                    continue
                contour_mask = np.zeros_like(edges)
                cv2.drawContours(contour_mask, [polygon], -1, 255, 2)
                support_mask = cv2.dilate(edges, np.ones((13, 13), dtype=np.uint8), iterations=1)
                boundary_pixels = max(1, int(np.count_nonzero(contour_mask)))
                edge_support = min(
                    1.0,
                    float(np.count_nonzero((contour_mask > 0) & (support_mask > 0)))
                    / boundary_pixels,
                )
                area_fraction = area / image_area
                bounding_ratio = max(width, height) / max(1, min(width, height))
                expected_ratio = max(tray_length_cm, tray_width_cm) / min(
                    tray_length_cm, tray_width_cm
                )
                aspect_score = float(
                    np.exp(-abs(np.log(bounding_ratio / expected_ratio)))
                )
                size_score = min(1.0, area_fraction / 0.40)
                shape_score = min(1.0, rectangularity / 0.75)
                confidence = (
                    0.45 * aspect_score
                    + 0.25 * size_score
                    + 0.20 * shape_score
                    + 0.10 * edge_support
                )
                points = polygon.reshape(-1, 2).astype(int).tolist()
                candidates.append((area, confidence, points))
            if not candidates:
                return None, 0.0
            _, confidence, bounds = max(candidates, key=lambda item: item[0])
            if confidence <= 0.90:
                return None, confidence
            return bounds, confidence
        except Exception as exc:
            logger.warning("Tray boundary detection unavailable; using full-image calibration: %s", exc)
            return None, 0.0

    def estimate_depth_map(
        self,
        image_source: Any,
        tray_length_cm: float = 35.0,
        tray_width_cm: float = 25.0,
    ) -> Dict[str, Any]:
        try:
            image = self._open_image(image_source) if image_source is not None else None
        except Exception as exc:
            logger.exception("Uploaded image could not be decoded for depth estimation.")
            image = None
            image_error = str(exc)
        else:
            image_error = None
        if image is None:
            return {
                "depthMap": None,
                "depthConfidence": 0.0,
                "modelAvailable": False,
                "modelId": self.model_id,
                "fallbackReason": (
                    f"The uploaded image could not be opened for depth estimation: {image_error}"
                    if image_error else "The uploaded image could not be opened for depth estimation."
                ),
                "imageWidth": None,
                "imageHeight": None,
                "trayBounds": None,
                "trayBoundaryConfidence": 0.0,
            }

        tray_bounds, tray_boundary_confidence = self._detect_tray_bounds(
            image,
            tray_length_cm=tray_length_cm,
            tray_width_cm=tray_width_cm,
        )
        if not self._ensure_model():
            return {
                "depthMap": None,
                "depthConfidence": 0.0,
                "modelAvailable": False,
                "modelId": self.model_id,
                "fallbackReason": f"Depth Anything V2 is unavailable: {self._load_error}",
                "imageWidth": image.width,
                "imageHeight": image.height,
                "trayBounds": tray_bounds,
                "trayBoundaryConfidence": tray_boundary_confidence,
            }

        try:
            inputs = self._processor(images=image, return_tensors="pt")
            inputs = {key: value.to(self._device) for key, value in inputs.items()}
            with self._torch.inference_mode():
                outputs = self._model(**inputs)
                predicted_depth = outputs.predicted_depth
                predicted_depth = self._torch.nn.functional.interpolate(
                    predicted_depth.unsqueeze(1),
                    size=(image.height, image.width),
                    mode="bicubic",
                    align_corners=False,
                )[0, 0]
            depth = predicted_depth.detach().float().cpu().numpy()
            finite_mask = np.isfinite(depth)
            if not finite_mask.any():
                raise ValueError("Depth model returned no finite pixels.")
            low, high = np.percentile(depth[finite_mask], [2, 98])
            if not np.isfinite(low) or not np.isfinite(high) or high - low <= 1e-6:
                raise ValueError("Depth model returned a flat or invalid depth map.")
            normalized = np.zeros(depth.shape, dtype=np.float32)
            normalized[finite_mask] = np.clip(
                (depth[finite_mask] - low) / (high - low),
                0.0,
                1.0,
            )
            valid_ratio = float(finite_mask.mean())
            contrast = float(np.percentile(normalized[finite_mask], 95) - np.percentile(normalized[finite_mask], 5))
            is_metric = "metric" in self.model_id.lower()
            if is_metric:
                median_depth_m = float(np.median(depth[finite_mask]))
                plausible_range = 1.0 if 0.2 <= median_depth_m <= 10.0 else 0.5
                depth_confidence = float(
                    np.clip(valid_ratio * plausible_range * min(1.0, contrast / 0.35), 0.0, 1.0)
                )
            else:
                depth_confidence = float(
                    np.clip(valid_ratio * min(1.0, contrast / 0.75), 0.0, 1.0)
                )
            return {
                "depthMap": depth if is_metric else normalized,
                "normalizedDepthMap": normalized,
                "depthMapUnit": "meters" if is_metric else "relative",
                "metricDepth": is_metric,
                "depthConfidence": depth_confidence,
                "modelAvailable": True,
                "modelId": self.model_id,
                "fallbackReason": None,
                "imageWidth": image.width,
                "imageHeight": image.height,
                "trayBounds": tray_bounds,
                "trayBoundaryConfidence": tray_boundary_confidence,
            }
        except Exception as exc:
            logger.exception("Depth Anything V2 inference failed; area-only fallback will be used.")
            return {
                "depthMap": None,
                "depthConfidence": 0.0,
                "modelAvailable": False,
                "modelId": self.model_id,
                "fallbackReason": f"Depth inference failed: {exc}",
                "imageWidth": image.width,
                "imageHeight": image.height,
                "trayBounds": tray_bounds,
                "trayBoundaryConfidence": tray_boundary_confidence,
            }

    @staticmethod
    def _coordinates_to_pixels(
        detection: Dict[str, Any],
        image_width: int,
        image_height: int,
    ) -> Tuple[int, int, int, int]:
        coords = detection.get("coordinates") or detection.get("boundingBox") or {}
        x1 = coords.get("x1")
        y1 = coords.get("y1")
        x2 = coords.get("x2")
        y2 = coords.get("y2")
        if all(isinstance(value, (int, float)) for value in (x1, y1, x2, y2)):
            left, top, right, bottom = int(x1), int(y1), int(x2), int(y2)
        else:
            x = float(coords.get("x", 0))
            y = float(coords.get("y", 0))
            width = float(coords.get("width", 0))
            height = float(coords.get("height", 0))
            if max(abs(x), abs(y), abs(width), abs(height)) <= 100:
                left = int(safe_round(x * image_width / 100, 0) or 0)
                top = int(safe_round(y * image_height / 100, 0) or 0)
                right = int(safe_round((x + width) * image_width / 100, 0) or 0)
                bottom = int(safe_round((y + height) * image_height / 100, 0) or 0)
            else:
                left = int(safe_round(x, 0) or 0)
                top = int(safe_round(y, 0) or 0)
                right = int(safe_round(x + width, 0) or 0)
                bottom = int(safe_round(y + height, 0) or 0)
        left = max(0, min(image_width, left))
        top = max(0, min(image_height, top))
        right = max(left, min(image_width, right))
        bottom = max(top, min(image_height, bottom))
        return left, top, right, bottom

    @classmethod
    def measure_regions(
        cls,
        detections: List[Dict[str, Any]],
        depth_result: Dict[str, Any],
        tray_length_cm: float,
        tray_width_cm: float,
        tray_depth_cm: float,
    ) -> List[Dict[str, Any]]:
        depth_map = depth_result.get("depthMap")
        image_width = int(depth_result.get("imageWidth") or 0)
        image_height = int(depth_result.get("imageHeight") or 0)
        if image_width <= 0 or image_height <= 0:
            image_width = int((depth_map.shape[1] if depth_map is not None else 640))
            image_height = int((depth_map.shape[0] if depth_map is not None else 480))

        tray_bounds = depth_result.get("trayBounds")
        if tray_bounds:
            points = np.asarray(tray_bounds, dtype=np.float32)
            tray_pixel_area = abs(
                float(np.dot(points[:, 0], np.roll(points[:, 1], 1))
                      - np.dot(points[:, 1], np.roll(points[:, 0], 1)))
            ) / 2.0
        else:
            tray_pixel_area = float(image_width * image_height)
        tray_pixel_area = max(1.0, tray_pixel_area)
        tray_physical_area = tray_length_cm * tray_width_cm
        results = []

        for detection in detections:
            left, top, right, bottom = cls._coordinates_to_pixels(
                detection, image_width, image_height
            )
            pixel_area = max(0, right - left) * max(0, bottom - top)
            area_cm2 = tray_physical_area * pixel_area / tray_pixel_area
            depth_cm = None
            max_depth_cm = None
            item_depth_confidence = 0.0
            depth_warning = None

            if depth_map is not None and pixel_area > 0:
                crop = depth_map[top:bottom, left:right]
                valid_crop = crop[np.isfinite(crop)]
                if valid_crop.size:
                    pad_x = max(2, (right - left) // 5)
                    pad_y = max(2, (bottom - top) // 5)
                    outer_left = max(0, left - pad_x)
                    outer_top = max(0, top - pad_y)
                    outer_right = min(image_width, right + pad_x)
                    outer_bottom = min(image_height, bottom + pad_y)
                    outer = depth_map[outer_top:outer_bottom, outer_left:outer_right]
                    ring_mask = np.ones(outer.shape, dtype=bool)
                    ring_mask[top - outer_top:bottom - outer_top, left - outer_left:right - outer_left] = False
                    background = outer[ring_mask]
                    background = background[np.isfinite(background)]
                    if background.size:
                        baseline = float(np.median(background))
                        differences = np.abs(valid_crop - baseline)
                    else:
                        baseline = float(np.percentile(valid_crop, 10))
                        differences = np.maximum(0.0, valid_crop - baseline)
                    if depth_result.get("metricDepth"):
                        measured_depth_cm = float(np.median(differences)) * 100.0
                        depth_cm = min(tray_depth_cm, measured_depth_cm)
                        max_depth_cm = min(
                            tray_depth_cm,
                            float(np.percentile(differences, 90)) * 100.0,
                        )
                        contrast = measured_depth_cm
                        depth_plausibility = max(
                            0.0,
                            1.0 - max(0.0, measured_depth_cm - tray_depth_cm) / tray_depth_cm,
                        )
                        if depth_plausibility <= 0.05:
                            depth_warning = (
                                "Depth estimate exceeded the configured tray depth."
                            )
                    else:
                        depth_cm = min(tray_depth_cm, float(np.median(differences)) * tray_depth_cm)
                        max_depth_cm = min(
                            tray_depth_cm,
                            float(np.percentile(differences, 90)) * tray_depth_cm,
                        )
                        contrast = float(np.median(differences))
                        depth_plausibility = 1.0
                    global_confidence = float(depth_result.get("depthConfidence") or 0.0)
                    item_depth_confidence = (
                        global_confidence
                        * min(1.0, max(0.0, contrast * 2.0))
                        * depth_plausibility
                    )

            detector_confidence = float(
                detection.get("confidence")
                if detection.get("confidence") is not None
                else (detection.get("confidencePercentage") or 0.0) / 100.0
            )
            results.append({
                "boxId": detection.get("boxId"),
                "foodClass": detection.get("foodClass") or detection.get("detectedClass"),
                "boundingBox": {"x1": left, "y1": top, "x2": right, "y2": bottom},
                "foodAreaPixels": int(pixel_area),
                "pixelCoverage": float(pixel_area / tray_pixel_area),
                "areaCm2": float(area_cm2),
                "averageDepthCm": depth_cm,
                "maxDepthCm": max_depth_cm,
                "depthMm": depth_cm * 10.0 if depth_cm is not None else None,
                "depthConfidence": item_depth_confidence,
                "depthWarning": depth_warning,
                "detectorConfidence": float(np.clip(detector_confidence, 0.0, 1.0)),
                "modelAvailable": depth_map is not None,
            })
        return results

    @staticmethod
    def save_depth_map(depth_result: Dict[str, Any], destination: Path) -> Optional[str]:
        depth_map = depth_result.get("depthMap")
        if depth_map is None:
            return None
        destination.parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(destination, depth_map=depth_map.astype(np.float32))
        return str(destination)

    @classmethod
    def render_debug_overlay(
        cls,
        image_source: Any,
        depth_result: Dict[str, Any],
        detections: List[Dict[str, Any]],
    ) -> Optional[str]:
        depth_map = depth_result.get("normalizedDepthMap")
        if depth_map is None:
            depth_map = depth_result.get("depthMap")
        image = cls._open_image(image_source) if image_source is not None else None
        if depth_map is None or image is None:
            return None
        colors = np.zeros((*depth_map.shape, 3), dtype=np.uint8)
        level = np.clip(depth_map, 0.0, 1.0)
        colors[:, :, 0] = np.clip(255 * np.maximum(0, 2 * level - 1), 0, 255).astype(np.uint8)
        colors[:, :, 1] = np.clip(255 * (1 - np.abs(2 * level - 1)), 0, 255).astype(np.uint8)
        colors[:, :, 2] = np.clip(255 * np.maximum(0, 1 - 2 * level), 0, 255).astype(np.uint8)
        heatmap = Image.fromarray(colors, mode="RGB").resize(image.size, Image.Resampling.BILINEAR)
        overlay = Image.blend(image, heatmap, 0.45)
        draw = ImageDraw.Draw(overlay)
        for detection in detections:
            left, top, right, bottom = cls._coordinates_to_pixels(
                detection, image.width, image.height
            )
            draw.rectangle((left, top, right, bottom), outline=(0, 255, 80), width=3)
            label = str(detection.get("detectedClass") or detection.get("foodClass") or "Food")
            draw.text((left + 3, max(0, top - 15)), label, fill=(0, 255, 80))
        buffer = io.BytesIO()
        overlay.save(buffer, format="JPEG", quality=85)
        return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")
