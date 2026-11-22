import unittest

import numpy as np

from services.depth_estimation_service import DepthEstimationService
from services.volume_estimation_service import VolumeEstimationService


class DepthRegionMeasurementTests(unittest.TestCase):
    def test_depth_regions_use_pixel_coverage_and_nearby_depth(self):
        depth_map = np.full((100, 200), 0.1, dtype=np.float32)
        depth_map[20:60, 20:60] = 0.6
        depth_map[20:60, 100:180] = 0.6
        result = DepthEstimationService.measure_regions(
            [
                {
                    "boxId": "small",
                    "foodClass": "Rice",
                    "confidence": 0.9,
                    "coordinates": {"x1": 20, "y1": 20, "x2": 60, "y2": 60},
                },
                {
                    "boxId": "large",
                    "foodClass": "Rice",
                    "confidence": 0.9,
                    "coordinates": {"x1": 100, "y1": 20, "x2": 180, "y2": 60},
                },
            ],
            {
                "depthMap": depth_map,
                "depthConfidence": 0.8,
                "modelAvailable": True,
                "imageWidth": 200,
                "imageHeight": 100,
                "trayBounds": None,
            },
            tray_length_cm=35,
            tray_width_cm=25,
            tray_depth_cm=3.2,
        )

        self.assertAlmostEqual(result[0]["areaCm2"] * 2, result[1]["areaCm2"])
        self.assertEqual(result[0]["foodAreaPixels"] * 2, result[1]["foodAreaPixels"])
        self.assertGreater(result[0]["averageDepthCm"], 0)
        self.assertEqual(result[0]["depthConfidence"], 0.8)

    def test_metric_depth_is_converted_from_meters_to_centimeters(self):
        depth_map = np.full((80, 120), 1.8, dtype=np.float32)
        depth_map[20:60, 30:90] = 1.78
        result = DepthEstimationService.measure_regions(
            [{
                "boxId": "dal",
                "foodClass": "Dal",
                "confidence": 0.9,
                "coordinates": {"x1": 30, "y1": 20, "x2": 90, "y2": 60},
            }],
            {
                "depthMap": depth_map,
                "metricDepth": True,
                "depthConfidence": 0.8,
                "modelAvailable": True,
                "imageWidth": 120,
                "imageHeight": 80,
            },
            tray_length_cm=35,
            tray_width_cm=25,
            tray_depth_cm=3.2,
        )

        self.assertAlmostEqual(result[0]["averageDepthCm"], 2.0, places=4)
        self.assertAlmostEqual(result[0]["depthMm"], 20.0, places=3)

    def test_metric_depth_beyond_tray_calibration_uses_explicit_area_fallback(self):
        depth_map = np.full((100, 160), 1.8, dtype=np.float32)
        depth_map[25:75, 35:95] = 1.7
        detection = {
            "boxId": "rice",
            "foodClass": "Rice",
            "confidence": 0.9,
            "coordinates": {"x1": 35, "y1": 25, "x2": 95, "y2": 75},
        }
        measured = DepthEstimationService.measure_regions(
            [detection],
            {
                "depthMap": depth_map,
                "metricDepth": True,
                "depthConfidence": 0.9,
                "modelAvailable": True,
                "imageWidth": 160,
                "imageHeight": 100,
            },
            tray_length_cm=35,
            tray_width_cm=25,
            tray_depth_cm=3.2,
        )
        self.assertEqual(measured[0]["depthConfidence"], 0)
        self.assertEqual(measured[0]["depthWarning"], "Depth estimate exceeded the configured tray depth.")

        estimate = VolumeEstimationService.estimate_volumes_and_weights(
            [{"boxId": "rice", "foodClass": "Rice"}],
            measured,
            density_table=[{"key": "rice", "label": "Rice", "densityGPerCm3": 0.85}],
            fallback_fill_ratio=0.25,
            tray_depth_cm=3.2,
        )[0]
        self.assertEqual(estimate["estimationMethod"], "AREA_ONLY_FALLBACK")
        self.assertEqual(
            estimate["fallbackNotice"],
            "Depth estimate unreliable. Using fallback portion estimation.",
        )


class VolumeEstimationTests(unittest.TestCase):
    def test_weight_scales_with_measured_area_and_uses_food_density(self):
        segments = [
            {"boxId": "small", "foodClass": "Rice"},
            {"boxId": "medium", "foodClass": "Rice"},
            {"boxId": "large", "foodClass": "Rice"},
        ]
        depths = [
            {
                "boxId": "small",
                "areaCm2": 50,
                "averageDepthCm": 1.0,
                "foodAreaPixels": 10000,
                "pixelCoverage": 0.02,
                "depthConfidence": 0.8,
                "detectorConfidence": 0.9,
            },
            {
                "boxId": "medium",
                "areaCm2": 100,
                "averageDepthCm": 1.0,
                "foodAreaPixels": 20000,
                "pixelCoverage": 0.04,
                "depthConfidence": 0.8,
                "detectorConfidence": 0.9,
            },
            {
                "boxId": "large",
                "areaCm2": 200,
                "averageDepthCm": 1.0,
                "foodAreaPixels": 40000,
                "pixelCoverage": 0.08,
                "depthConfidence": 0.8,
                "detectorConfidence": 0.9,
            },
        ]

        result = VolumeEstimationService.estimate_volumes_and_weights(
            segments,
            depths,
            density_table=[{"key": "rice", "label": "Rice", "densityGPerCm3": 0.85}],
        )

        weights = [item["estimatedWeight"] for item in result]
        self.assertEqual(weights, [42.5, 85.0, 170.0])
        self.assertEqual(result[0]["volumeCm3"], 50.0)
        self.assertEqual(result[0]["estimationMethod"], "DEPTH_ANYTHING_V2_VOLUME")
        self.assertGreater(result[2]["portionConfidence"], result[0]["portionConfidence"])

    def test_area_fallback_is_dynamic_and_explicitly_marked(self):
        result = VolumeEstimationService.estimate_volumes_and_weights(
            [{"boxId": "rice", "foodClass": "Rice"}],
            [{
                "boxId": "rice",
                "areaCm2": 100,
                "averageDepthCm": None,
                "foodAreaPixels": 10000,
                "detectorConfidence": 0.9,
                "depthConfidence": 0,
            }],
            density_table=[{"key": "rice", "label": "Rice", "densityGPerCm3": 0.85}],
            fallback_fill_ratio=0.2,
            tray_depth_cm=3.0,
        )[0]

        self.assertEqual(result["volumeCm3"], 60.0)
        self.assertEqual(result["estimatedWeight"], 51.0)
        self.assertEqual(result["estimationMethod"], "AREA_ONLY_FALLBACK")
        self.assertEqual(
            result["fallbackNotice"],
            "Depth model unavailable. Using fallback portion estimation.",
        )

    def test_custom_food_density_overrides_generic_density(self):
        weight = VolumeEstimationService.estimate_volumes_and_weights(
            [{"boxId": "custom", "foodClass": "Idli"}],
            [{
                "boxId": "custom",
                "areaCm2": 20,
                "averageDepthCm": 1,
                "foodAreaPixels": 1000,
                "detectorConfidence": 0.8,
                "depthConfidence": 0.7,
            }],
            density_table=[
                {"key": "default", "label": "Other Food", "densityGPerCm3": 1},
                {"key": "idli", "label": "Idli", "densityGPerCm3": 0.75},
            ],
        )[0]

        self.assertEqual(weight["densityGperCm3"], 0.75)
        self.assertEqual(weight["estimatedWeight"], 15.0)


if __name__ == "__main__":
    unittest.main()
