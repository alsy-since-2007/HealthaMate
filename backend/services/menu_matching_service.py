from datetime import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy import func

from models import (
    db,
    FoodItem,
    MenuDay,
    MenuDetectionCorrection,
    MenuMeal,
    MenuMealItem,
    MonthlyMenu,
)
from services.nutrition_service import NutritionService


class MenuMatchingService:
    """Menu Intelligence Engine (Module 2).
    Maps generic AI-detected food classes (e.g., 'Rice', 'Dal', 'VegetableCurry')
    to the exact scheduled dish in the IIM Sambalpur Mess Menu for the current day and meal slot.
    """

    @classmethod
    def get_current_day_of_week(cls) -> str:
        """Return uppercase current day of week (e.g., 'MONDAY')."""
        days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
        return days[datetime.now().weekday()]

    @classmethod
    def get_active_menu(cls) -> Optional[MonthlyMenu]:
        """Fetch active monthly menu cycle."""
        return MonthlyMenu.query.filter_by(is_active=True).first()

    @classmethod
    def map_generic_to_dish(
        cls,
        generic_class: str,
        day_of_week: Optional[str] = None,
        meal_type: str = "LUNCH",
    ) -> Dict[str, Any]:
        """Map a single generic detected class to exact scheduled mess dish.
        Example:
            Rice → Jeera Rice
            Dal → Navratan Dal
            VegetableCurry → Cabbage Matar
        """
        dow = (day_of_week or cls.get_current_day_of_week()).upper()
        m_type = meal_type.upper()
        norm_class = generic_class.lower().strip()

        # 1. Resolve candidates from today's active menu before using the catalog.
        active_menu = cls.get_active_menu()
        if active_menu:
            menu_day = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=dow).first()
            menu_meal = (
                MenuMeal.query.filter_by(menu_day_id=menu_day.id, meal_type=m_type).first()
                if menu_day else None
            )
            menu_items = menu_meal.items if menu_meal else []
            candidates = cls._menu_candidates(menu_items, norm_class)
            matching_items = [
                item for item in menu_items
                if item.food_item and cls._matches_generic_food(norm_class, item)
            ]
            if len(matching_items) == 1:
                matched_item = matching_items[0]
                return cls._build_mapping_result(
                    generic_class,
                    matched_item.food_item,
                    True,
                    dow,
                    m_type,
                    matched_item,
                    candidates=cls._menu_candidates(matching_items, norm_class),
                    menu_context_available=True,
                )
            if len(matching_items) > 1:
                return cls._build_mapping_result(
                    generic_class,
                    None,
                    False,
                    dow,
                    m_type,
                    candidates=cls._menu_candidates(matching_items, norm_class),
                    menu_context_available=True,
                    requires_menu_choice=True,
                )

            return cls._build_mapping_result(
                generic_class,
                None,
                False,
                dow,
                m_type,
                candidates=candidates,
                menu_context_available=True,
            )

        # Preserve catalog mapping when no active menu is available.
        fallback_food = cls._find_global_fallback(norm_class)
        return cls._build_mapping_result(generic_class, fallback_food, False, dow, m_type)

    @staticmethod
    def _matches_generic_food(generic_class: str, menu_item: MenuMealItem) -> bool:
        food = menu_item.food_item
        food_name = food.name.lower().strip()
        category = (food.category or "").lower()
        item_category = (menu_item.category or "").lower()
        if generic_class == food_name or generic_class in food_name or food_name in generic_class:
            return True

        if "rice" in generic_class or generic_class in ("biryani", "pulao", "grain"):
            return "rice" in category or any(term in food_name for term in ("rice", "biryani", "pulao"))
        if any(term in generic_class for term in ("dal", "lentil", "sambar", "sambhar")):
            return "dal" in category or any(term in food_name for term in ("dal", "sambhar", "sambar"))
        if "paneer" in generic_class:
            return "paneer" in category or "paneer" in food_name
        if any(term in generic_class for term in (
            "vegetable", "sabji", "curry", "gravy", "bhindi", "gobhi",
            "aloo", "matar", "rajma", "chole", "bhaji",
        )):
            is_non_vegetarian = any(term in food_name for term in ("chicken", "egg", "meat", "fish", "mutton"))
            return (
                not is_non_vegetarian
                and category != "non-veg"
                and (
                    category in ("sabji", "vegetable")
                    or item_category == "vegetable"
                    or any(term in food_name for term in ("curry", "masala", "bhindi", "bhaji"))
                )
            )
        if any(term in generic_class for term in ("roti", "bread", "phulka", "paratha", "naan", "poori")):
            return "bread" in category or any(term in food_name for term in ("roti", "bread", "phulka", "paratha", "naan", "poori"))
        if any(term in generic_class for term in ("curd", "raita", "dahi", "dairy", "chaach")):
            return "dairy" in category or any(term in food_name for term in ("curd", "raita", "dahi", "chaach"))
        if "salad" in generic_class:
            return "salad" in category or "salad" in food_name
        if any(term in generic_class for term in ("dessert", "sweet", "jamun", "kheer", "halwa")):
            return "dessert" in category or any(term in food_name for term in ("jamun", "kheer", "halwa"))
        if any(term in generic_class for term in ("chicken", "egg", "omelet", "omelette", "meat", "non-veg", "fish", "mutton")):
            return "non-veg" in category or any(
                term in food_name
                for term in ("chicken", "egg", "omelet", "omelette", "meat", "fish", "mutton")
            )
        if any(term in generic_class for term in ("tea", "chai", "coffee", "milk")):
            return "dairy" in category or any(term in food_name for term in ("tea", "chai", "coffee", "milk"))
        return False

    @classmethod
    def _find_global_fallback(cls, norm_class: str) -> Optional[FoodItem]:
        """Find best matching food item in the global FoodItem table."""
        # Common synonym dictionary mapping internal YOLO classes to actual cafeteria dishes
        synonyms = {
            "vegetablecurry": "Bhindi Masala",
            "vegetable": "Bhindi Masala",
            "curry": "Bhindi Masala",
            "gravy": "Chicken Curry",
            "rice": "Jeera Rice",
            "dal": "Dal Tadka",
            "paneer": "Paneer Butter Masala",
            "roti": "Tawa Roti",
            "phulka": "Butter Phulka",
            "paratha": "Plain Paratha",
            "kulcha": "Amritsari Kulcha",
            "raita": "Boondi Raita",
            "salad": "Fresh Green Salad",
            "papad": "Roasted Papad",
            "egg": "Boiled Egg",
            "boiledegg": "Boiled Egg",
            "chicken": "Chicken Curry",
            "chicken + gravy": "Chicken Curry",
            "kofta": "Malai Kofta",
            "pakora": "Kadhi Pakora",
            "tea": "Masala Chai",
            "coffee": "Filter Coffee",
            "milk": "Hot Toned Milk",
        }
        fallback_name = synonyms.get(norm_class)
        if fallback_name:
            named_food = FoodItem.query.filter(FoodItem.name.ilike(f"%{fallback_name}%")).first()
            if named_food:
                return named_food

        # Exact or partial match on name
        direct_match = FoodItem.query.filter(FoodItem.name.ilike(f"%{norm_class}%")).first()
        if direct_match:
            return direct_match

        # Match on category
        cat_match = FoodItem.query.filter(FoodItem.category.ilike(f"%{norm_class}%")).first()
        if cat_match:
            return cat_match

        # Final default fallback
        return FoodItem.query.first()

    @classmethod
    def _build_mapping_result(
        cls,
        generic_class: str,
        food_item: Optional[FoodItem],
        menu_match_found: bool,
        day_of_week: str,
        meal_type: str,
        menu_item: Optional[MenuMealItem] = None,
        candidates: Optional[List[Dict[str, Any]]] = None,
        menu_context_available: bool = False,
        requires_menu_choice: bool = False,
    ) -> Dict[str, Any]:
        """Construct structured menu resolution mapping."""
        if menu_match_found:
            rationale = (
                f'Matched generic "{generic_class}" to "{food_item.name}" '
                f"from today's {day_of_week} {meal_type} mess menu."
            )
        elif food_item:
            rationale = (
                f'Fallback generic "{generic_class}" matched to catalog item '
                f'"{food_item.name}" (not scheduled on today\'s {day_of_week} {meal_type} menu).'
            )
        else:
            rationale = f'No matching item was found on today\'s {day_of_week} {meal_type} menu.'

        result = {
            "genericClass": generic_class,
            "mappedDish": food_item.name if food_item else generic_class,
            "dishCategory": food_item.category if food_item else "Unknown",
            "menuMatchFound": menu_match_found,
            "rationale": rationale,
            "foodItem": food_item,
            "menuItemId": menu_item.id if menu_item else None,
            "candidateMenuItems": candidates if candidates is not None else [],
            "menuContextAvailable": menu_context_available,
            "requiresMenuChoice": requires_menu_choice,
        }
        return result

    @staticmethod
    def _menu_candidates(
        items: List[MenuMealItem],
        generic_label: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        item_ids = [item.id for item in items if item.id]
        correction_counts = {}
        if generic_label and item_ids:
            correction_rows = (
                db.session.query(
                    MenuDetectionCorrection.menu_item_id,
                    func.count(MenuDetectionCorrection.id),
                )
                .filter(
                    MenuDetectionCorrection.detected_label == generic_label.casefold(),
                    MenuDetectionCorrection.user_confirmed.is_(True),
                    MenuDetectionCorrection.menu_item_id.in_(item_ids),
                )
                .group_by(MenuDetectionCorrection.menu_item_id)
                .all()
            )
            correction_counts = dict(correction_rows)

        candidates = []
        for item in items:
            if not item.food_item:
                continue
            food = item.food_item
            food_profile = food.to_dict()
            nutrition = NutritionService.get_food_item_nutrition(food.name)
            if nutrition and not getattr(food, "nutrition_available", True):
                food_profile.update({
                    "servingSize": nutrition["serving_size"],
                    "calories": nutrition["calories"],
                    "protein": nutrition["protein"],
                    "carbohydrates": nutrition["carbs"],
                    "fat": nutrition["fat"],
                    "fiber": nutrition["fiber"],
                    "nutritionAvailable": True,
                    "nutritionSource": "food_database",
                })
            elif not food_profile.get("nutritionAvailable"):
                estimated = NutritionService._estimate_from_food_category(
                    food.name,
                    food.serving_size or 100,
                )
                if estimated:
                    food_profile.update({
                        "servingSize": food.serving_size or 100,
                        "calories": estimated["calories"],
                        "protein": estimated["protein"],
                        "carbohydrates": estimated["carbs"],
                        "fat": estimated["fat"],
                        "fiber": estimated["fiber"],
                        "nutritionAvailable": True,
                        "nutritionSource": "estimated",
                        "estimatedValuesUsed": True,
                        "isEstimated": True,
                    })
            candidates.append({
                "id": item.id,
                "name": food.name,
                "category": food.category,
                "foodItem": food_profile,
                "correctionCount": correction_counts.get(item.id, 0),
            })
        candidates.sort(key=lambda candidate: candidate["correctionCount"], reverse=True)
        return candidates

    @classmethod
    def resolve_final_prediction(
        cls,
        generic_class: str,
        day_of_week: Optional[str] = None,
        meal_type: str = "LUNCH",
    ) -> Dict[str, Any]:
        """Return the final dish resolution with explicit confidence."""
        mapped = cls.map_generic_to_dish(generic_class, day_of_week, meal_type)
        confidence = 0.92 if mapped.get("menuMatchFound") else 0.71
        label = str(generic_class or "").lower()
        if any(term in label for term in ["vegetable", "dal", "chicken", "rice", "paneer", "roti", "curd", "kadhi", "pakora"]):
            confidence = max(confidence, 0.86)
        return {
            "genericClass": generic_class,
            "finalDish": mapped.get("mappedDish"),
            "confidence": round(confidence, 2),
            "menuMatchFound": mapped.get("menuMatchFound", False),
            "source": "menu_context" if mapped.get("menuMatchFound") else "fallback_catalog",
            "rationale": mapped.get("rationale"),
        }

    @classmethod
    def map_detected_list(
        cls,
        generic_foods: List[str],
        day_of_week: Optional[str] = None,
        meal_type: str = "LUNCH",
    ) -> List[Dict[str, Any]]:
        """Map a list of generic food classes to exact menu dishes."""
        results = []
        for food_class in generic_foods:
            mapped = cls.map_generic_to_dish(food_class, day_of_week, meal_type)
            results.append(mapped)
        return results
