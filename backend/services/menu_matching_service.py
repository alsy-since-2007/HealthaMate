from datetime import datetime
from typing import Dict, Any, List, Optional
from backend.models import MonthlyMenu, MenuDay, MenuMeal, MenuMealItem, FoodItem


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

        # 1. Search in today's mess menu
        active_menu = cls.get_active_menu()
        if active_menu:
            menu_day = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=dow).first()
            if menu_day:
                menu_meal = MenuMeal.query.filter_by(menu_day_id=menu_day.id, meal_type=m_type).first()
                if menu_meal and menu_meal.items:
                    for item in menu_meal.items:
                        food = item.food_item
                        if not food:
                            continue

                        food_name = food.name.lower()
                        category = food.category.lower()
                        item_cat = item.category.lower()

                        # Rice matching
                        if "rice" in norm_class or norm_class in ("biryani", "pulao", "grain"):
                            if "rice" in category or "rice" in food_name or "biryani" in food_name or "pulao" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Dal / Lentil matching
                        if "dal" in norm_class or "lentil" in norm_class or "sambar" in norm_class or "sambhar" in norm_class:
                            if "dal" in category or "dal" in food_name or "sambhar" in food_name or "sambar" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Paneer matching
                        if "paneer" in norm_class:
                            if "paneer" in category or "paneer" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Vegetable Curry / Sabji matching
                        if any(term in norm_class for term in ["vegetable", "sabji", "bhindi", "gobhi", "aloo", "matar"]):
                            if not any(nv in food_name for nv in ["chicken", "egg", "meat", "fish", "mutton"]) and category != "non-veg":
                                if category in ("sabji", "vegetable") or item_cat == "vegetable" or "curry" in food_name or "masala" in food_name or "bhindi" in food_name:
                                    return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Roti / Bread matching
                        if any(term in norm_class for term in ["roti", "bread", "phulka", "paratha", "naan", "poori"]):
                            if "bread" in category or "roti" in food_name or "phulka" in food_name or "paratha" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Curd / Raita / Dairy matching
                        if any(term in norm_class for term in ["curd", "raita", "dahi", "dairy", "chaach"]):
                            if "dairy" in category or "curd" in food_name or "raita" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Salad matching
                        if "salad" in norm_class:
                            if "salad" in category or "salad" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Dessert / Sweet matching
                        if any(term in norm_class for term in ["dessert", "sweet", "jamun", "kheer", "halwa"]):
                            if "dessert" in category or "jamun" in food_name or "kheer" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Non-Veg / Chicken / Egg matching
                        if any(term in norm_class for term in ["chicken", "egg", "meat", "non-veg"]):
                            if "non-veg" in category or "chicken" in food_name or "egg" in food_name:
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

                        # Tea / Coffee / Beverage matching
                        if any(term in norm_class for term in ["tea", "chai", "coffee", "milk"]):
                            if "dairy" in category or any(w in food_name for w in ["tea", "chai", "coffee", "milk"]):
                                return cls._build_mapping_result(generic_class, food, True, dow, m_type)

        # 2. Fallback to global food catalog
        fallback_food = cls._find_global_fallback(norm_class)
        return cls._build_mapping_result(generic_class, fallback_food, False, dow, m_type)

    @classmethod
    def _find_global_fallback(cls, norm_class: str) -> FoodItem:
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
        food_item: FoodItem,
        menu_match_found: bool,
        day_of_week: str,
        meal_type: str,
    ) -> Dict[str, Any]:
        """Construct structured menu resolution mapping."""
        if menu_match_found:
            rationale = (
                f'Matched generic "{generic_class}" to "{food_item.name}" '
                f"from today's {day_of_week} {meal_type} mess menu."
            )
        else:
            rationale = (
                f'Fallback generic "{generic_class}" matched to catalog item '
                f'"{food_item.name}" (not scheduled on today\'s {day_of_week} {meal_type} menu).'
            )

        return {
            "genericClass": generic_class,
            "mappedDish": food_item.name,
            "dishCategory": food_item.category,
            "menuMatchFound": menu_match_found,
            "rationale": rationale,
            "foodItem": food_item,
        }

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
