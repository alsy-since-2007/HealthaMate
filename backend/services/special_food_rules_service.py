from typing import Dict, Any, Optional

# Standard unit portion benchmarks for Indian Breads and discrete cafeteria items
COUNT_BASED_FOOD_SPECS: Dict[str, Dict[str, Any]] = {
    "roti": {
        "displayName": "Tawa Roti / Phulka",
        "standardUnitWeightGrams": 35.0,
        "caloriesPerPiece": 85.0,
        "proteinPerPiece": 2.8,
        "carbsPerPiece": 17.5,
        "fatPerPiece": 0.6,
        "fiberPerPiece": 2.4,
        "unitLabel": "rotis",
    },
    "butter phulka": {
        "displayName": "Butter Phulka",
        "standardUnitWeightGrams": 35.0,
        "caloriesPerPiece": 110.0,
        "proteinPerPiece": 2.8,
        "carbsPerPiece": 17.5,
        "fatPerPiece": 3.5,
        "fiberPerPiece": 2.4,
        "unitLabel": "phulkas",
    },
    "paratha": {
        "displayName": "Plain Tawa Paratha",
        "standardUnitWeightGrams": 55.0,
        "caloriesPerPiece": 160.0,
        "proteinPerPiece": 3.8,
        "carbsPerPiece": 24.5,
        "fatPerPiece": 5.5,
        "fiberPerPiece": 3.0,
        "unitLabel": "parathas",
    },
    "methi paratha": {
        "displayName": "Methi Paratha",
        "standardUnitWeightGrams": 60.0,
        "caloriesPerPiece": 165.0,
        "proteinPerPiece": 4.5,
        "carbsPerPiece": 25.0,
        "fatPerPiece": 5.5,
        "fiberPerPiece": 3.5,
        "unitLabel": "parathas",
    },
    "kulcha": {
        "displayName": "Amritsari / Plain Kulcha",
        "standardUnitWeightGrams": 70.0,
        "caloriesPerPiece": 190.0,
        "proteinPerPiece": 5.2,
        "carbsPerPiece": 36.0,
        "fatPerPiece": 3.0,
        "fiberPerPiece": 2.5,
        "unitLabel": "kulchas",
    },
    "poori": {
        "displayName": "Poori",
        "standardUnitWeightGrams": 30.0,
        "caloriesPerPiece": 125.0,
        "proteinPerPiece": 2.2,
        "carbsPerPiece": 14.5,
        "fatPerPiece": 6.8,
        "fiberPerPiece": 1.5,
        "unitLabel": "pooris",
    },
    "boiled egg": {
        "displayName": "Boiled Egg",
        "standardUnitWeightGrams": 50.0,
        "caloriesPerPiece": 78.0,
        "proteinPerPiece": 6.3,
        "carbsPerPiece": 0.6,
        "fatPerPiece": 5.3,
        "fiberPerPiece": 0.0,
        "unitLabel": "eggs",
    },
    "idli": {
        "displayName": "Steamed Idli",
        "standardUnitWeightGrams": 60.0,
        "caloriesPerPiece": 65.0,
        "proteinPerPiece": 2.2,
        "carbsPerPiece": 12.8,
        "fatPerPiece": 0.6,
        "fiberPerPiece": 1.2,
        "unitLabel": "idlis",
    },
    "gulab jamun": {
        "displayName": "Gulab Jamun",
        "standardUnitWeightGrams": 50.0,
        "caloriesPerPiece": 175.0,
        "proteinPerPiece": 2.5,
        "carbsPerPiece": 26.0,
        "fatPerPiece": 7.0,
        "fiberPerPiece": 0.4,
        "unitLabel": "pieces",
    },
    "papad": {
        "displayName": "Roasted Papad",
        "standardUnitWeightGrams": 15.0,
        "caloriesPerPiece": 45.0,
        "proteinPerPiece": 3.2,
        "carbsPerPiece": 7.0,
        "fatPerPiece": 0.4,
        "fiberPerPiece": 1.2,
        "unitLabel": "papads",
    },
}

# Improvement 1: Piece-Based Quantity Estimation (Never ask user quantity)
# For: Chicken, Paneer, Kofta, Pakora, Egg
PIECE_BASED_FOOD_SPECS: Dict[str, Dict[str, Any]] = {
    "chicken": {
        "displayName": "Chicken",
        "averagePieceWeightGrams": 28.0,
        "errorPercentage": 0.15,  # ±15%
        "hiddenFoodCorrectionFactor": 1.0,
        "defaultPieces": 4,
        "confidence": 0.88,
        "confidencePercentage": 88,
        "unitLabel": "pieces",
    },
    "paneer": {
        "displayName": "Paneer",
        "averagePieceWeightGrams": 25.0,
        "errorPercentage": 0.12,  # ±12%
        "hiddenFoodCorrectionFactor": 1.0,
        "defaultPieces": 4,
        "confidence": 0.90,
        "confidencePercentage": 90,
        "unitLabel": "cubes",
    },
    "kofta": {
        "displayName": "Kofta",
        "averagePieceWeightGrams": 35.0,
        "errorPercentage": 0.15,  # ±15%
        "hiddenFoodCorrectionFactor": 1.0,
        "defaultPieces": 2,
        "confidence": 0.88,
        "confidencePercentage": 88,
        "unitLabel": "pieces",
    },
    "pakora": {
        "displayName": "Pakora",
        "averagePieceWeightGrams": 25.0,
        "errorPercentage": 0.15,  # ±15%
        "hiddenFoodCorrectionFactor": 1.0,
        "defaultPieces": 3,
        "confidence": 0.87,
        "confidencePercentage": 87,
        "unitLabel": "pieces",
    },
    "egg": {
        "displayName": "Egg",
        "averagePieceWeightGrams": 50.0,
        "errorPercentage": 0.08,  # ±8%
        "hiddenFoodCorrectionFactor": 1.0,
        "defaultPieces": 2,
        "confidence": 0.95,
        "confidencePercentage": 95,
        "unitLabel": "eggs",
    },
}

# Indian Breads that strictly use the "Ask Once" rule
BREAD_ASK_ONCE_KEYS = {"roti", "phulka", "paratha", "kulcha"}


class SpecialFoodRulesService:
    """Special Food Rules Service.
    Addresses items where depth/volumetric camera estimation is physically unreliable.
    1. Breads (Roti, Paratha, Kulcha, Phulka): Ask Once rule for count.
    2. Piece-Based Dishes (Chicken, Paneer, Kofta, Pakora, Egg): Automated piece counting,
       average piece weights, hidden-food correction, error range, and confidence. NEVER asks user.
    """

    @classmethod
    def is_count_based(cls, food_name: str) -> bool:
        """Check if a dish strictly requires user count (Roti, Paratha, Kulcha, Phulka)."""
        norm = food_name.lower().strip()
        return any(key in norm for key in BREAD_ASK_ONCE_KEYS)

    @classmethod
    def is_piece_based(cls, food_name: str) -> bool:
        """Check if a dish qualifies for automated piece-based estimation (NEVER asks user)."""
        norm = food_name.lower().replace(" ", "").replace("_", "")
        return any(k in norm for k in PIECE_BASED_FOOD_SPECS.keys())

    @classmethod
    def get_piece_spec(cls, food_name: str) -> Optional[Dict[str, Any]]:
        """Retrieve piece-based specifications for Chicken, Paneer, Kofta, Pakora, Egg."""
        norm = food_name.lower().replace(" ", "").replace("_", "")
        for key, spec in PIECE_BASED_FOOD_SPECS.items():
            if key in norm:
                return spec
        return None

    @classmethod
    def calculate_piece_based_quantity(
        cls,
        food_name: str,
        detected_count: Optional[int] = None,
        area_cm2: float = 80.0,
        depth_mm: float = 25.0,
    ) -> Dict[str, Any]:
        """Calculate piece-based quantity for Chicken, Paneer, Kofta, Pakora, Egg.
        Never asks user quantity.
        1. Count detected objects.
        2. Use standard average piece weights.
        3. Apply hidden-food correction factor.
        4. Calculate Detected Count, Estimated Weight, Error Range, Confidence.
        """
        spec = cls.get_piece_spec(food_name)
        if not spec:
            spec = PIECE_BASED_FOOD_SPECS["chicken"]

        avg_weight = spec["averagePieceWeightGrams"]
        err_pct = spec["errorPercentage"]
        hidden_factor = spec["hiddenFoodCorrectionFactor"]

        # 1. Count detected objects
        if detected_count is not None and detected_count > 0:
            count = detected_count
        else:
            count = spec["defaultPieces"]
            if area_cm2 > 110:
                count += 1
            elif area_cm2 < 45:
                count = max(1, count - 1)

        # 2 & 3. Standard average piece weights + hidden food correction factor
        effective_hidden = hidden_factor
        if depth_mm > 26.0 and count >= 3:
            effective_hidden = 1.0  # Gravy depth already compensated

        raw_weight = count * avg_weight * effective_hidden
        est_weight = round(raw_weight, 1)

        # 4. Error range (e.g. 112g * 0.15 = 16.8g ≈ 17g -> Final: 112g ±17g)
        error_margin = round(est_weight * err_pct)
        error_range_str = f"±{int(round(err_pct * 100))}%"
        final_display = f"{int(round(est_weight))}g ±{error_margin}g"

        return {
            "foodClass": spec["displayName"],
            "detectedCount": count,
            "pieceCount": count,
            "averagePieceWeight": avg_weight,
            "estimatedWeight": est_weight,
            "errorMargin": error_margin,
            "errorPercentage": int(round(err_pct * 100)),
            "errorRange": error_range_str,
            "weightDisplay": final_display,
            "confidence": spec["confidence"],
            "confidencePercentage": spec["confidencePercentage"],
            "isPieceBased": True,
            "isCountBased": True,
            "doNotAskUser": True,
            "hiddenFoodCorrectionFactor": effective_hidden,
        }

    @classmethod
    def get_rule_spec(cls, food_name: str) -> Optional[Dict[str, Any]]:
        """Retrieve bread count-based specifications."""
        norm = food_name.lower().strip()
        for key, spec in COUNT_BASED_FOOD_SPECS.items():
            if key in norm:
                return spec
        return None

    @classmethod
    def calculate_from_count(
        cls,
        food_name: str,
        piece_count: int = 2,
    ) -> Dict[str, Any]:
        """Compute exact weight and macros for Indian breads based on Ask Once count."""
        spec = cls.get_rule_spec(food_name)
        if not spec:
            unit_weight = 35.0
            spec = COUNT_BASED_FOOD_SPECS["roti"]
        else:
            unit_weight = spec["standardUnitWeightGrams"]

        total_weight = unit_weight * piece_count
        return {
            "foodName": spec["displayName"],
            "pieceCount": piece_count,
            "unitWeightGrams": unit_weight,
            "totalWeightGrams": total_weight,
            "calories": round(spec["caloriesPerPiece"] * piece_count),
            "protein": round(spec["proteinPerPiece"] * piece_count, 1),
            "carbs": round(spec["carbsPerPiece"] * piece_count, 1),
            "fat": round(spec["fatPerPiece"] * piece_count, 1),
            "fiber": round(spec["fiberPerPiece"] * piece_count, 1),
            "isCountBased": True,
            "isPieceBased": False,
            "doNotAskUser": False,
            "estimationMethod": "DETERMINISTIC_COUNT_BASED",
        }
