import csv
from pathlib import Path
from typing import Dict, Any, List, Optional
from backend.models import FoodItem, NutritionData


class NutritionService:
    """Nutrition Calculation Engine (Module 6).
    Reads nutrition data from database and CSV files.
    Calculates calories, protein, carbs, fat, and fiber proportionally from exact dish + estimated weight.
    """

    _csv_cache: Optional[Dict[str, Dict[str, Any]]] = None

    @classmethod
    def _load_csv_cache(cls) -> Dict[str, Dict[str, Any]]:
        """Load and cache benchmark nutrition CSV data."""
        if cls._csv_cache is not None:
            return cls._csv_cache

        cls._csv_cache = {}
        csv_path = Path(__file__).resolve().parent.parent / "database" / "nutrition_data.csv"
        if csv_path.exists():
            try:
                with open(csv_path, mode="r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        name_key = row["food_name"].strip().lower()
                        cls._csv_cache[name_key] = {
                            "food_name": row["food_name"].strip(),
                            "serving_size": float(row.get("serving_size", 100)),
                            "calories": float(row.get("calories", 0)),
                            "protein": float(row.get("protein", 0)),
                            "carbs": float(row.get("carbs", 0)),
                            "fat": float(row.get("fat", 0)),
                            "fiber": float(row.get("fiber", 0)),
                            "category": row.get("category", "Dish"),
                        }
            except Exception as e:
                print(f"[NutritionService] Error loading CSV: {e}")

        return cls._csv_cache

    @classmethod
    def calculate_dish_nutrition(
        cls,
        dish_name: str,
        weight_grams: float,
    ) -> Dict[str, Any]:
        """Compute exact macros for a single dish and portion size."""
        # 1. Check in database first
        food = FoodItem.query.filter(FoodItem.name.ilike(f"%{dish_name}%")).first()
        if food:
            ratio = weight_grams / (food.serving_size if food.serving_size > 0 else 100.0)
            return {
                "foodName": food.name,
                "category": food.category,
                "weightGrams": round(weight_grams, 1),
                "calories": round(food.calories * ratio),
                "protein": round(food.protein * ratio, 1),
                "carbs": round(food.carbohydrates * ratio, 1),
                "fat": round(food.fat * ratio, 1),
                "fiber": round(food.fiber * ratio, 1),
                "sodium": round(food.sodium * ratio, 1) if food.sodium else 0.0,
                "potassium": round(food.potassium * ratio, 1) if food.potassium else 0.0,
                "foodItemId": food.id,
            }

        # 2. Check in CSV cache
        cache = cls._load_csv_cache()
        key = dish_name.strip().lower()
        row = cache.get(key)
        if not row:
            # Partial search in cache
            for k, val in cache.items():
                if k in key or key in k:
                    row = val
                    break

        if row:
            ratio = weight_grams / (row["serving_size"] if row["serving_size"] > 0 else 100.0)
            return {
                "foodName": row["food_name"],
                "category": row.get("category", "Dish"),
                "weightGrams": round(weight_grams, 1),
                "calories": round(row["calories"] * ratio),
                "protein": round(row["protein"] * ratio, 1),
                "carbs": round(row["carbs"] * ratio, 1),
                "fat": round(row["fat"] * ratio, 1),
                "fiber": round(row["fiber"] * ratio, 1),
                "foodItemId": None,
            }

        # 3. Default generic baseline (approx 150 kcal / 100g)
        factor = weight_grams / 100.0
        return {
            "foodName": dish_name,
            "category": "Generic",
            "weightGrams": round(weight_grams, 1),
            "calories": round(150.0 * factor),
            "protein": round(4.0 * factor, 1),
            "carbs": round(25.0 * factor, 1),
            "fat": round(4.0 * factor, 1),
            "fiber": round(2.0 * factor, 1),
            "foodItemId": None,
        }

    @classmethod
    def calculate_tray_nutrition(
        cls,
        dishes: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Aggregate total macros for an entire tray of dishes.
        Input dishes list format:
            [{"dishName": "Jeera Rice", "weight": 180}, {"dishName": "Navratan Dal", "weight": 130}, ...]
        Returns:
            {
                "calories": 650,
                "protein": 28,
                "carbs": 85,
                "fat": 18,
                "fiber": 12,
                "items": [...]
            }
        """
        item_nutritions = []
        total_cal = 0.0
        total_protein = 0.0
        total_carbs = 0.0
        total_fat = 0.0
        total_fiber = 0.0

        for item in dishes:
            name = item.get("dishName") or item.get("foodName") or item.get("foodClass", "Dish")
            weight = float(item.get("weight") or item.get("estimatedWeight") or 100.0)

            nutri = cls.calculate_dish_nutrition(name, weight)
            # Copy over boxId / genericClass if present
            if "boxId" in item:
                nutri["boxId"] = item["boxId"]
            if "genericClass" in item:
                nutri["genericClass"] = item["genericClass"]

            item_nutritions.append(nutri)
            total_cal += nutri["calories"]
            total_protein += nutri["protein"]
            total_carbs += nutri["carbs"]
            total_fat += nutri["fat"]
            total_fiber += nutri["fiber"]

        return {
            "calories": round(total_cal),
            "protein": round(total_protein, 1),
            "carbs": round(total_carbs, 1),
            "fat": round(total_fat, 1),
            "fiber": round(total_fiber, 1),
            "items": item_nutritions,
        }
