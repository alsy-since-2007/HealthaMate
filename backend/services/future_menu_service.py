from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional
from models import (
    db,
    User,
    Profile,
    MonthlyMenu,
    MenuDay,
    MenuMeal,
    MenuMealItem,
    MealHistory,
    FavoriteFood,
)


class FutureMenuService:
    """Flagship Future Menu Intelligence Engine.
    Unlike conventional trackers that only analyze historical food logs,
    HealthMate analyzes tomorrow's and upcoming weekly mess schedules to provide
    proactive forward-looking meal strategies, calorie banking, and favorite food alignment.
    """

    DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]

    @classmethod
    def get_tomorrow_day(cls) -> str:
        idx = (datetime.now().weekday() + 1) % 7
        return cls.DAYS[idx]

    @classmethod
    def analyze_future_menu_strategy(
        cls,
        user_id: str,
        target_day: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Generate forward-planning meal suggestions combining tomorrow's menu, goals, and favorite foods."""
        user = db.session.get(User, user_id)
        if not user or not user.profile or not user.profile.onboarding_complete:
            return {"error": "Complete onboarding before generating menu strategies"}

        profile = user.profile
        if profile.target_calories is None or profile.target_protein is None:
            return {"error": "Completed profile targets are required to generate menu strategies"}
        tomorrow_dow = (target_day or cls.get_tomorrow_day()).upper()

        # Retrieve active menu for tomorrow
        active_menu = MonthlyMenu.query.filter_by(is_active=True).first()
        tomorrow_day_menu = None
        scheduled_meals = []
        if active_menu:
            mday = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=tomorrow_dow).first()
            if mday:
                tomorrow_day_menu = mday
                scheduled_meals = [m.to_dict() for m in mday.meals]

        # Get student's favorite and disliked foods
        favorites = [f.food_name.lower() for f in profile.favorite_foods if not f.is_disliked]
        disliked = [f.food_name.lower() for f in profile.favorite_foods if f.is_disliked]

        # Calculate today's current intake so far
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        today_meals = MealHistory.query.filter(
            MealHistory.user_id == user_id,
            MealHistory.created_at >= today_start,
        ).all()
        today_cals = sum(m.total_calories for m in today_meals)
        cal_diff = today_cals - profile.target_calories

        strategies: List[Dict[str, Any]] = []

        # 1. Favorite Food Detection in Tomorrow's Menu
        tomorrow_dishes = []
        if tomorrow_day_menu:
            for m in tomorrow_day_menu.meals:
                for item in m.items:
                    food_name = item.food_item.name
                    tomorrow_dishes.append({
                        "name": food_name,
                        "mealType": m.meal_type,
                        "category": item.food_item.category,
                        "protein": item.food_item.protein,
                        "calories": item.food_item.calories,
                    })

        matching_favs = [
            d for d in tomorrow_dishes
            if any(fav in d["name"].lower() for fav in favorites)
        ]

        if matching_favs:
            fav_dish = matching_favs[0]
            if cal_diff > 100:
                strategies.append({
                    "type": "CALORIE_BANKING",
                    "priority": "HIGH",
                    "title": f"Tomorrow: Favorite Dish '{fav_dish['name']}' Scheduled",
                    "suggestion": (
                        f"You are currently {round(cal_diff)} kcal above your target today. "
                        f"However, {fav_dish['name']} ({fav_dish['mealType']}) is served tomorrow and is in your favorites! "
                        f"Strategy: Reduce dinner carbohydrates tonight by 30% to save a calorie buffer and fully enjoy {fav_dish['name']} tomorrow."
                    ),
                    "targetDish": fav_dish["name"],
                    "mealType": fav_dish["mealType"],
                })
            else:
                strategies.append({
                    "type": "FAVORITE_FOOD_ALERT",
                    "priority": "NORMAL",
                    "title": f"Favorite Dish Alert: {fav_dish['name']}",
                    "suggestion": (
                        f"Tomorrow's {fav_dish['mealType']} serves {fav_dish['name']}. "
                        f"Allocate 350 kcal in your morning meal planning to hit your target effortlessly."
                    ),
                    "targetDish": fav_dish["name"],
                    "mealType": fav_dish["mealType"],
                })

        # 2. High-Protein Dish Planning for Hypertrophy
        goal = (profile.goal_type or "").upper()
        high_protein_tomorrow = [
            d for d in tomorrow_dishes
            if d["category"] in ("Paneer", "Non-Veg", "Dal") and d["protein"] >= 8.0
        ]

        if high_protein_tomorrow and goal in ("MUSCLE_GAIN", "LEAN_BULK"):
            p_dish = high_protein_tomorrow[0]
            strategies.append({
                "type": "PROTEIN_FORWARD_PLAN",
                "priority": "HIGH",
                "title": f"High-Protein Schedule: {p_dish['name']}",
                "suggestion": (
                    f"Tomorrow's mess provides {p_dish['name']} ({round(p_dish['protein'], 1)}g protein/serving). "
                    f"Take a double katori serving at {p_dish['mealType']} to secure 28-35g of your {round(profile.target_protein)}g daily protein goal."
                ),
                "targetDish": p_dish["name"],
                "mealType": p_dish["mealType"],
            })

        # 3. Disliked Food Substitution Notice
        matching_disliked = [
            d for d in tomorrow_dishes
            if any(dis in d["name"].lower() for dis in disliked)
        ]
        if matching_disliked:
            dis_dish = matching_disliked[0]
            strategies.append({
                "type": "DISLIKED_FOOD_SUBSTITUTION",
                "priority": "NORMAL",
                "title": f"Menu Notice: {dis_dish['name']} Scheduled",
                "suggestion": (
                    f"Tomorrow's {dis_dish['mealType']} includes {dis_dish['name']}, which is on your disliked list. "
                    f"Healthy Alternative: Take an extra serving of Dal Tadka or Plain Curd to maintain balanced protein and caloric density."
                ),
                "targetDish": dis_dish["name"],
                "mealType": dis_dish["mealType"],
            })

        # 4. Weekly Horizon Preview
        return {
            "targetDay": tomorrow_dow,
            "tomorrowMenu": scheduled_meals,
            "strategies": strategies,
            "favoriteDishesTomorrow": [d["name"] for d in matching_favs],
            "highProteinDishesTomorrow": [d["name"] for d in high_protein_tomorrow],
        }
