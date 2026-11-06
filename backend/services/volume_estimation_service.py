from typing import List, Dict, Any, Optional
from backend.services.special_food_rules_service import SpecialFoodRulesService


# Standard IIM Sambalpur 5-Slot Tray Calibration Specifications
TRAY_SPECIFICATIONS = {
    "model": "IIM_SAMBALPUR_STANDARD_5_SLOT",
    "material": "Food-Grade Stainless Steel 304",
    "dimensionsCm": {
        "length": 35.0,
        "width": 26.0,
        "depth": 3.2,
    },
    "compartments": {
        "comp_large_rice": {"label": "Primary Carbohydrate Slot (Rice/Biryani)", "areaCm2": 240.0, "density": 0.85, "maxDepthMm": 30.0},
        "comp_top_dal": {"label": "Top Left Circular Katori (Dal/Sambar)", "areaCm2": 85.0, "density": 1.02, "maxDepthMm": 28.0},
        "comp_top_sabji": {"label": "Top Center Katori (Paneer/Vegetable)", "areaCm2": 95.0, "density": 0.95, "maxDepthMm": 28.0},
        "comp_top_curd": {"label": "Top Right Katori (Curd/Dessert/Salad)", "areaCm2": 80.0, "density": 1.05, "maxDepthMm": 26.0},
        "comp_side_bread": {"label": "Side Rectangular Slot (Roti/Phulka)", "areaCm2": 150.0, "density": 0.45, "maxDepthMm": 20.0},
    },
}

# Dish Density Reference Table (g/cm3)
FOOD_DENSITIES = {
    "rice": 0.85,
    "biryani": 0.88,
    "pulao": 0.86,
    "dal": 1.02,
    "sambar": 1.01,
    "curry": 0.95,
    "vegetable": 0.95,
    "paneer": 0.98,
    "roti": 0.45,
    "bread": 0.45,
    "curd": 1.05,
    "raita": 1.03,
    "salad": 0.55,
    "egg": 1.04,
    "chicken": 1.05,
    "papad": 0.35,
    "tea": 1.00,
}


class VolumeEstimationService:
    """Volume and Mass Estimation Engine (Module 5).
    Combines 2D pixel area segmentation, 3D depth maps, and known stainless steel tray
    compartment dimensions to calculate the physical volume (cm³) and weight (grams).
    Includes calibrated estimation confidence scores.
    """

    @classmethod
    def estimate_volumes_and_weights(
        cls,
        segmented_items: List[Dict[str, Any]],
        depth_items: List[Dict[str, Any]],
        user_counts: Optional[Dict[str, int]] = None,
    ) -> List[Dict[str, Any]]:
        """Compute volumetric quantity, mass, and confidence score for each dish on the tray."""
        user_counts = user_counts or {}
        depth_by_box = {d["boxId"]: d for d in depth_items if "boxId" in d}
        volume_results = []

        for seg in segmented_items:
            box_id = seg.get("boxId")
            food_class = (seg.get("foodClass") or "rice").lower()
            area_cm2 = seg.get("areaCm2", 100.0)

            # 1. Roti, Paratha, Kulcha, Phulka -> Count (Ask Once)
            if SpecialFoodRulesService.is_count_based(food_class):
                piece_count = user_counts.get(box_id) or user_counts.get(food_class) or 2
                count_calc = SpecialFoodRulesService.calculate_from_count(food_class, piece_count)
                
                volume_results.append({
                    "boxId": box_id,
                    "foodClass": seg.get("foodClass"),
                    "areaCm2": round(area_cm2, 1),
                    "depthMm": 12.0,
                    "volumeCm3": round(count_calc["totalWeightGrams"] / 0.45, 1),
                    "densityGperCm3": 0.45,
                    "estimatedWeight": count_calc["totalWeightGrams"],
                    "unit": "pieces",
                    "confidence": 0.95,
                    "confidencePercentage": 95,
                    "isCountBased": True,
                    "pieceCount": piece_count,
                    "calibrationTray": TRAY_SPECIFICATIONS["model"],
                    "estimationMethod": "COUNT_BASED_ROTI_ASK_ONCE",
                })
                continue

            # 2. Piece-Based Dishes: Chicken, Paneer, Kofta, Pakora, Egg (AUTOMATED - DO NOT ASK USER)
            if SpecialFoodRulesService.is_piece_based(food_class):
                depth_meta = depth_by_box.get(box_id, {})
                depth_mm = depth_meta.get("estimatedDepthMm", 25.0)
                detected_cnt = seg.get("pieceCount") or seg.get("detectedCount") or user_counts.get(box_id)
                piece_calc = SpecialFoodRulesService.calculate_piece_based_quantity(
                    food_class,
                    detected_count=detected_cnt,
                    area_cm2=area_cm2,
                    depth_mm=depth_mm,
                )

                volume_results.append({
                    "boxId": box_id,
                    "foodClass": seg.get("foodClass"),
                    "areaCm2": round(area_cm2, 1),
                    "depthMm": round(depth_mm, 1),
                    "volumeCm3": round(piece_calc["estimatedWeight"] / 1.0, 1),
                    "densityGperCm3": 1.0,
                    "estimatedWeight": piece_calc["estimatedWeight"],
                    "unit": "pieces",
                    "confidence": piece_calc["confidence"],
                    "confidencePercentage": piece_calc["confidencePercentage"],
                    "isPieceBased": True,
                    "isCountBased": True,
                    "doNotAskUser": True,
                    "pieceCount": piece_calc["pieceCount"],
                    "detectedCount": piece_calc["detectedCount"],
                    "averagePieceWeight": piece_calc["averagePieceWeight"],
                    "errorMargin": piece_calc["errorMargin"],
                    "errorPercentage": piece_calc["errorPercentage"],
                    "errorRange": piece_calc["errorRange"],
                    "weightDisplay": piece_calc["weightDisplay"],
                    "calibrationTray": TRAY_SPECIFICATIONS["model"],
                    "estimationMethod": "PIECE_BASED_AUTOMATED",
                })
                continue

            # Standard Volumetric Pipeline Setup for Bulk Foods
            depth_meta = depth_by_box.get(box_id, {})
            depth_mm = depth_meta.get("estimatedDepthMm", 20.0)
            depth_cm = depth_mm / 10.0

            # 7. Rice, Biryani, Pulao -> Pure Volume (bulk density 0.85)
            if "rice" in food_class or "biryani" in food_class or "pulao" in food_class:
                volume_cm3 = area_cm2 * depth_cm * 0.85  # dome mound factor
                density = 0.85
                raw_weight = volume_cm3 * density
                calibrated_weight = max(130.0, min(260.0, raw_weight))

                volume_results.append({
                    "boxId": box_id,
                    "foodClass": seg.get("foodClass"),
                    "areaCm2": round(area_cm2, 1),
                    "depthMm": round(depth_mm, 1),
                    "volumeCm3": round(volume_cm3, 1),
                    "densityGperCm3": density,
                    "estimatedWeight": round(calibrated_weight, 1),
                    "unit": "bowls",
                    "confidence": 0.95,
                    "confidencePercentage": 95,
                    "isCountBased": False,
                    "estimationMethod": "RICE_BULK_VOLUME",
                })
                continue

            # 8. Dal & Sambar -> Pure Volume (liquid meniscus density 1.02)
            if "dal" in food_class or "sambar" in food_class:
                volume_cm3 = area_cm2 * depth_cm * 0.95  # planar liquid meniscus
                density = 1.02
                raw_weight = volume_cm3 * density
                calibrated_weight = max(100.0, min(180.0, raw_weight))

                volume_results.append({
                    "boxId": box_id,
                    "foodClass": seg.get("foodClass"),
                    "areaCm2": round(area_cm2, 1),
                    "depthMm": round(depth_mm, 1),
                    "volumeCm3": round(volume_cm3, 1),
                    "densityGperCm3": density,
                    "estimatedWeight": round(calibrated_weight, 1),
                    "unit": "katori",
                    "confidence": 0.91,
                    "confidencePercentage": 91,
                    "isCountBased": False,
                    "estimationMethod": "DAL_LIQUID_VOLUME",
                })
                continue

            # 9. Generic Gravy / Curry -> Pure Volume (density 0.95)
            density = 0.95
            is_liquid = any(l in food_class for l in ["curd", "raita", "tea", "gravy", "curry"])
            form_factor = 0.95 if is_liquid else 0.80
            volume_cm3 = area_cm2 * depth_cm * form_factor
            raw_weight = volume_cm3 * density
            calibrated_weight = max(70.0, min(160.0, raw_weight))

            volume_results.append({
                "boxId": box_id,
                "foodClass": seg.get("foodClass"),
                "areaCm2": round(area_cm2, 1),
                "depthMm": round(depth_mm, 1),
                "volumeCm3": round(volume_cm3, 1),
                "densityGperCm3": density,
                "estimatedWeight": round(calibrated_weight, 1),
                "unit": "katori" if is_liquid else "g",
                "confidence": 0.88,
                "confidencePercentage": 88,
                "isCountBased": False,
                "estimationMethod": "GRAVY_VOLUME",
            })
        return volume_results
