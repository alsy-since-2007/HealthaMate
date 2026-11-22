import csv
from pathlib import Path
from typing import Dict, Any, List, Optional
from models import FoodItem, NutritionData
from utils.numeric import safe_float, safe_round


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
                            "serving_size": float(row.get("serving_size_g") or row.get("serving_size") or 100),
                            "calories": float(row.get("calories", 0)),
                            "protein": float(row.get("protein_g") or row.get("protein") or 0),
                            "carbs": float(row.get("carbs_g") or row.get("carbs") or 0),
                            "fat": float(row.get("fat_g") or row.get("fat") or 0),
                            "fiber": float(row.get("fiber_g") or row.get("fiber") or 0),
                            "sodium": float(row.get("sodium_mg") or row.get("sodium") or 0),
                            "potassium": float(row.get("potassium_mg") or row.get("potassium") or 0),
                            "calcium": float(row.get("calcium_mg") or row.get("calcium") or 0),
                            "iron": float(row.get("iron_mg") or row.get("iron") or 0),
                            "sugar": float(row.get("sugar_g") or row.get("sugar") or 0),
                            "category": row.get("food_class") or row.get("category") or "Dish",
                            "diet_type": "VEGETARIAN" if row.get("vegetarian", "true").lower() == "true" else "NON_VEGETARIAN",
                            "nutrition_available": True,
                        }
            except Exception as e:
                print(f"[NutritionService] Error loading CSV: {e}")

        return cls._csv_cache

    @classmethod
    def get_food_item_nutrition(cls, dish_name: str) -> Optional[Dict[str, Any]]:
        cache = cls._load_csv_cache()
        return cache.get((dish_name or "").strip().lower())

    @staticmethod
    def _generic_category(food_name: str) -> Optional[str]:
        name = (food_name or "").strip().lower()
        if any(term in name for term in ("rice", "biryani", "pulao", "grain")):
            return "Rice"
        if any(term in name for term in ("dal", "lentil", "sambar", "sambhar")):
            return "Dal"
        if any(term in name for term in ("roti", "bread", "phulka", "paratha", "naan")):
            return "Bread"
        if any(term in name for term in ("curd", "raita", "dahi", "dairy", "chaach")):
            return "Dairy"
        if "egg" in name:
            return "Egg"
        if any(term in name for term in ("chicken", "mutton", "fish", "meat", "non-veg")):
            return "Chicken"
        if "paneer" in name:
            return "Paneer"
        if "salad" in name:
            return "Salad"
        if any(term in name for term in ("rajma", "chole", "legume")):
            return "Legume"
        if any(term in name for term in ("curry", "sabji", "vegetable", "bhaji", "masala")):
            return "Vegetable Curry"
        return None

    @classmethod
    def _estimate_from_food_category(cls, food_name: str, weight_grams: float) -> Optional[Dict[str, Any]]:
        weight = safe_float(weight_grams)
        if weight is None:
            return None
        category = cls._generic_category(food_name)
        if not category:
            return None

        foods = FoodItem.query.filter_by(category=category, nutrition_available=True).all()
        if not foods:
            return None
        valid_foods = [food for food in foods if food.serving_size and food.serving_size > 0]
        if not valid_foods:
            return None

        macro_fields = {
            "calories": "calories",
            "protein": "protein",
            "carbs": "carbohydrates",
            "fat": "fat",
            "fiber": "fiber",
        }
        estimated = {}
        for output_key, field_name in macro_fields.items():
            per_100g = []
            for food in valid_foods:
                macro_value = safe_float(getattr(food, field_name, None))
                serving_size = safe_float(food.serving_size)
                if macro_value is not None and serving_size is not None and serving_size > 0:
                    per_100g.append(macro_value * 100 / serving_size)
            digits = 0 if output_key == "calories" else 1
            estimated[output_key] = (
                safe_round(sum(per_100g) / len(per_100g) * weight / 100, digits)
                if per_100g else None
            )

        return {
            "foodName": food_name,
            "category": category,
            "weightGrams": safe_round(weight, 1),
            **estimated,
            "nutritionAvailable": all(value is not None for value in estimated.values()),
            "nutritionSource": "estimated",
            "isEstimated": True,
            "foodItemId": None,
        }

    @staticmethod
    def _scaled_value(value, ratio: float, digits: int):
        numeric_value = safe_float(value)
        if numeric_value is None:
            return None
        return safe_round(numeric_value * ratio, digits)

    @staticmethod
    def _unavailable_nutrition(dish_name: str, weight_grams=None) -> Dict[str, Any]:
        return {
            "foodName": dish_name,
            "category": "Generic",
            "weightGrams": safe_round(weight_grams, 1),
            "calories": None,
            "protein": None,
            "carbs": None,
            "fat": None,
            "fiber": None,
            "nutritionAvailable": False,
            "nutritionSource": "unavailable",
            "foodItemId": None,
        }

    @classmethod
    def calculate_dish_nutrition(
        cls,
        dish_name: str,
        weight_grams: Optional[float],
    ) -> Dict[str, Any]:
        """Compute exact macros for a single dish and portion size."""
        weight = safe_float(weight_grams)
        if weight is None:
            return cls._unavailable_nutrition(dish_name)

        key = (dish_name or "").strip().lower()
        cache = cls._load_csv_cache()
        row = cache.get(key)

        # 1. Check in database first
        food = FoodItem.query.filter(FoodItem.name.ilike((dish_name or "").strip())).first()
        if food and getattr(food, "nutrition_available", True):
            serving_size = safe_float(food.serving_size)
            ratio = weight / (serving_size if serving_size is not None and serving_size > 0 else 100.0)
            nutrition_values = {
                "calories": cls._scaled_value(food.calories, ratio, 0),
                "protein": cls._scaled_value(food.protein, ratio, 1),
                "carbs": cls._scaled_value(food.carbohydrates, ratio, 1),
                "fat": cls._scaled_value(food.fat, ratio, 1),
                "fiber": cls._scaled_value(food.fiber, ratio, 1),
            }
            return {
                "foodName": food.name,
                "category": food.category,
                "weightGrams": safe_round(weight, 1),
                **nutrition_values,
                "nutritionAvailable": all(value is not None for value in nutrition_values.values()),
                "nutritionSource": "food_database",
                "sodium": cls._scaled_value(food.sodium, ratio, 1),
                "potassium": cls._scaled_value(food.potassium, ratio, 1),
                "foodItemId": food.id,
            }
        nutrition_record = NutritionData.query.filter(
            NutritionData.food_name.ilike((dish_name or "").strip())
        ).first()
        if nutrition_record:
            serving_size = safe_float(nutrition_record.serving_size)
            ratio = weight / (
                serving_size if serving_size is not None and serving_size > 0 else 100.0
            )
            nutrition_values = {
                "calories": cls._scaled_value(nutrition_record.calories, ratio, 0),
                "protein": cls._scaled_value(nutrition_record.protein, ratio, 1),
                "carbs": cls._scaled_value(nutrition_record.carbs, ratio, 1),
                "fat": cls._scaled_value(nutrition_record.fat, ratio, 1),
                "fiber": cls._scaled_value(nutrition_record.fiber, ratio, 1),
            }
            return {
                "foodName": nutrition_record.food_name,
                "category": nutrition_record.category or "Dish",
                "weightGrams": safe_round(weight, 1),
                **nutrition_values,
                "nutritionAvailable": all(value is not None for value in nutrition_values.values()),
                "nutritionSource": "food_database",
                "foodItemId": food.id if food else None,
            }

        if row:
            serving_size = safe_float(row.get("serving_size"))
            ratio = weight / (
                serving_size if serving_size is not None and serving_size > 0 else 100.0
            )
            nutrition_values = {
                "calories": cls._scaled_value(row.get("calories"), ratio, 0),
                "protein": cls._scaled_value(row.get("protein"), ratio, 1),
                "carbs": cls._scaled_value(row.get("carbs"), ratio, 1),
                "fat": cls._scaled_value(row.get("fat"), ratio, 1),
                "fiber": cls._scaled_value(row.get("fiber"), ratio, 1),
            }
            return {
                "foodName": row["food_name"],
                "category": row.get("category", "Dish"),
                "weightGrams": safe_round(weight, 1),
                **nutrition_values,
                "nutritionAvailable": all(value is not None for value in nutrition_values.values()),
                "nutritionSource": "food_database",
                "foodItemId": None,
            }

        estimate = cls._estimate_from_food_category(dish_name, weight_grams)
        if estimate:
            return estimate

        return cls._unavailable_nutrition(dish_name, weight)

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
        all_nutrition_available = True
        estimated_values_used = False
        nutrition_sources = set()

        for item in dishes:
            name = item.get("dishName") or item.get("foodName") or item.get("foodClass", "Dish")
            weight = safe_float(item.get("weight"))
            if weight is None:
                weight = safe_float(item.get("estimatedWeight"))

            nutri = cls.calculate_dish_nutrition(name, weight)
            # Copy over boxId / genericClass if present
            if "boxId" in item:
                nutri["boxId"] = item["boxId"]
            if "genericClass" in item:
                nutri["genericClass"] = item["genericClass"]
            if item.get("nutritionSource") and not nutri.get("isEstimated"):
                nutri["nutritionSource"] = item["nutritionSource"]
            nutrition_sources.add(nutri.get("nutritionSource", "unavailable"))
            estimated_values_used = estimated_values_used or nutri.get("isEstimated", False)

            item_nutritions.append(nutri)
            if not nutri.get("nutritionAvailable", True):
                all_nutrition_available = False
                continue
            values = {
                "calories": safe_float(nutri.get("calories")),
                "protein": safe_float(nutri.get("protein")),
                "carbs": safe_float(nutri.get("carbs")),
                "fat": safe_float(nutri.get("fat")),
                "fiber": safe_float(nutri.get("fiber")),
            }
            if any(value is None for value in values.values()):
                all_nutrition_available = False
                continue
            total_cal += values["calories"]
            total_protein += values["protein"]
            total_carbs += values["carbs"]
            total_fat += values["fat"]
            total_fiber += values["fiber"]

        return {
            "calories": safe_round(total_cal, 0) if all_nutrition_available else None,
            "protein": safe_round(total_protein, 1) if all_nutrition_available else None,
            "carbs": safe_round(total_carbs, 1) if all_nutrition_available else None,
            "fat": safe_round(total_fat, 1) if all_nutrition_available else None,
            "fiber": safe_round(total_fiber, 1) if all_nutrition_available else None,
            "nutritionAvailable": all_nutrition_available,
            "estimatedValuesUsed": estimated_values_used,
            "nutritionSource": (
                "estimated" if estimated_values_used
                else "menu_item" if nutrition_sources == {"menu_item"}
                else "food_database" if all_nutrition_available
                else "unavailable"
            ),
            "items": item_nutritions,
        }
