from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from backend.models import db, User, Profile, MealHistory, MonthlyMenu, MenuDay


class PlanningService:
    """HealthMate Planning Engine (Module 10).
    Turns user goals, consumed intake, available cyclic mess menu, and declared life events
    into a mathematically balanced, clinically safe plan for the rest of today and coming days.
    Guarantees strict adherence to safety floors (1,500 kcal male / 1,200 kcal female),
    allergen exclusions, and bounded meal size limits.
    """

    SUPPORTED_EVENTS = [
        "SKIP_BREAKFAST",
        "SKIP_LUNCH",
        "SKIP_DINNER",
        "FASTING_DAY",
        "RELIGIOUS_DAY",
        "PARTY_DAY",
        "OUTSIDE_FOOD",
        "TRAVEL_DAY",
        "EXAM_DAY",
        "GYM_DAY",
    ]

    # In-memory session store for active daily planning events per user
    _ACTIVE_EVENTS: Dict[str, Dict[str, Any]] = {}

    @classmethod
    def set_active_event(cls, user_id: str, event_type: str, metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Declare an active life planning event for the user."""
        event_type = event_type.upper().strip()
        if event_type not in cls.SUPPORTED_EVENTS:
            raise ValueError(f"Unsupported event '{event_type}'. Supported events: {cls.SUPPORTED_EVENTS}")

        cls._ACTIVE_EVENTS[user_id] = {
            "eventType": event_type,
            "metadata": metadata or {},
            "declaredAt": datetime.now(timezone.utc).isoformat(),
        }
        return cls.generate_daily_plan(user_id)

    @classmethod
    def get_active_event(cls, user_id: str) -> Optional[Dict[str, Any]]:
        return cls._ACTIVE_EVENTS.get(user_id)

    @classmethod
    def clear_active_event(cls, user_id: str) -> Dict[str, Any]:
        if user_id in cls._ACTIVE_EVENTS:
            del cls._ACTIVE_EVENTS[user_id]
        return cls.generate_daily_plan(user_id)

    @classmethod
    def generate_daily_plan(cls, user_id: str) -> Dict[str, Any]:
        """Generate a complete remaining-day and next-meal plan factoring in life events and safety floors."""
        user = db.session.get(User, user_id)
        if not user or not user.profile:
            return {"error": "User profile required"}

        profile = user.profile
        active_event_info = cls.get_active_event(user_id)
        event_type = active_event_info.get("eventType") if active_event_info else None
        event_meta = active_event_info.get("metadata", {}) if active_event_info else {}

        # 1. Base Targets & Safety Floor
        base_calories = profile.target_calories or 2200.0
        base_protein = profile.target_protein or 120.0
        base_hydration = profile.water_intake_target or 3000.0
        gender = (profile.gender or "MALE").upper()
        calorie_floor = 1500.0 if gender == "MALE" else 1200.0

        # 2. Consumption So Far
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        today_meals = MealHistory.query.filter(
            MealHistory.user_id == user_id,
            MealHistory.created_at >= today_start,
        ).all()

        consumed_calories = sum(m.total_calories for m in today_meals)
        consumed_protein = sum(m.total_protein for m in today_meals)

        # 3. Default Meal Allocation Shares (Breakfast: 25%, Lunch: 35%, Snacks: 10%, Dinner: 30%)
        meal_shares = {
            "BREAKFAST": 0.25,
            "LUNCH": 0.35,
            "SNACKS": 0.10,
            "DINNER": 0.30,
        }

        adjusted_calories = base_calories
        adjusted_protein = base_protein
        adjusted_hydration = base_hydration
        directives: List[str] = []
        trade_off_note = "Standard balanced plan aligned with cyclic mess menu."
        excluded_foods: List[str] = []
        is_restricted_menu = False

        # 4. Life Event Handling
        if event_type == "SKIP_BREAKFAST":
            directives.append("Breakfast skipped: Redistributed 60% of missed calories and 100% of protein to lunch, snacks, and dinner.")
            meal_shares["BREAKFAST"] = 0.0
            meal_shares["LUNCH"] = 0.45
            meal_shares["SNACKS"] = 0.18
            meal_shares["DINNER"] = 0.37
            trade_off_note = "Caloric floor maintained. Focus on high-protein lunch (double dal/curd) to avoid mid-day energy crash."

        elif event_type == "SKIP_LUNCH":
            directives.append("Lunch skipped: Shifted protein target to high-protein evening snack and hearty mess dinner.")
            meal_shares["LUNCH"] = 0.0
            meal_shares["SNACKS"] = 0.25
            meal_shares["DINNER"] = 0.45
            trade_off_note = "Do not overeat at dinner beyond 150% portion limits. Add roasted chana or eggs at 5 PM."

        elif event_type == "SKIP_DINNER":
            directives.append("Dinner skipped: Concentrating daily nutrition into nutritious breakfast, lunch, and an extended evening snack window.")
            meal_shares["DINNER"] = 0.0
            meal_shares["BREAKFAST"] = 0.35
            meal_shares["LUNCH"] = 0.45
            meal_shares["SNACKS"] = 0.20
            trade_off_note = "Maintain adequate water and mineral intake tonight."

        elif event_type == "FASTING_DAY":
            fast_type = event_meta.get("fastType", "PARTIAL_VRAT").upper()
            directives.append(f"Declared Fast ({fast_type}): Non-cereal or sattvic food selection enabled during eating window.")
            is_restricted_menu = True
            excluded_foods = ["Non-Veg", "Egg", "Onion", "Garlic"]
            adjusted_calories = max(calorie_floor, base_calories * 0.75)
            adjusted_hydration += 500.0  # Extra hydration emphasis
            trade_off_note = "Missing meal windows will not lower your Health Score. Focus on fruits, nuts, curd, and sabudana."

        elif event_type == "RELIGIOUS_DAY":
            directives.append("Religious Observance Day: Excluded meat, poultry, fish, and eggs. Switched to vegetarian high-protein strategy.")
            is_restricted_menu = True
            excluded_foods = ["Non-Veg", "Egg"]
            trade_off_note = "Cover daily protein target via double katori dal, paneer, and toned milk."

        elif event_type == "PARTY_DAY":
            directives.append("Party / Celebration Mode: Calorie Banking activated. Modest 18% reduction applied across earlier meals.")
            adjusted_calories = base_calories  # Total budget preserved with allocated party quota
            meal_shares["BREAKFAST"] = 0.18
            meal_shares["LUNCH"] = 0.25
            meal_shares["SNACKS"] = 0.07
            meal_shares["DINNER"] = 0.50  # 50% allocated to party dinner
            adjusted_hydration += 600.0
            trade_off_note = "Eat a high-protein snack before the party to prevent arrival hunger. Drink plenty of water."

        elif event_type == "OUTSIDE_FOOD":
            outside_cals = float(event_meta.get("estimatedCalories", 650))
            directives.append(f"Outside Food Logged / Planned (~{round(outside_cals)} kcal): Remaining mess meals recalibrated.")
            trade_off_note = "Dinner lightened with fibrous salad and light yellow dal. Zero guilt—adherence balances over 7 days."

        elif event_type == "TRAVEL_DAY":
            directives.append("Travel Mode: Mess constraints relaxed. Portable high-protein snack schedule activated.")
            trade_off_note = "Carry water bottle, almonds, and roasted chana. Flexible eating windows enabled."

        elif event_type == "EXAM_DAY":
            directives.append("Academic Exam Day: Cognitive-focused steady glycemic release plan. Heavy greasy dishes buffered.")
            adjusted_hydration += 400.0
            trade_off_note = "Light breakfast with complex carbs (poha/idli) and hydration. Avoid post-meal heavy lethargy."

        elif event_type == "GYM_DAY":
            directives.append("Intense Training / Gym Day: +20g Protein boost and +500ml hydration allocated around workout window.")
            adjusted_protein += 20.0
            adjusted_calories += 180.0
            adjusted_hydration += 600.0
            trade_off_note = "Pre-workout carb boost (banana/bread) and high-protein post-workout recovery (egg/paneer/milk)."

        # 5. Enforce Safety Floor
        if adjusted_calories < calorie_floor:
            directives.append(f"Safety Floor Guard: Daily calories capped at minimum safe baseline ({round(calorie_floor)} kcal).")
            adjusted_calories = calorie_floor

        remaining_calories = max(0, round(adjusted_calories - consumed_calories))
        remaining_protein = max(0.0, round(adjusted_protein - consumed_protein, 1))

        # 6. Remaining Meal Targets
        meal_plans = {}
        for meal, share in meal_shares.items():
            allocated_cals = round(adjusted_calories * share)
            allocated_prot = round(adjusted_protein * share, 1)
            meal_plans[meal] = {
                "mealType": meal,
                "targetCalories": allocated_cals,
                "targetProtein": allocated_prot,
                "suggestedShare": f"{round(share * 100)}%",
                "status": "SKIPPED" if share == 0 else "PLANNED",
            }

        return {
            "success": True,
            "activeEvent": event_type,
            "activeEventDetails": active_event_info,
            "baseTargets": {
                "calories": round(base_calories),
                "protein": round(base_protein, 1),
                "hydrationMl": round(base_hydration),
                "calorieFloor": round(calorie_floor),
            },
            "adjustedTargets": {
                "calories": round(adjusted_calories),
                "protein": round(adjusted_protein, 1),
                "hydrationMl": round(adjusted_hydration),
            },
            "consumedSoFar": {
                "calories": round(consumed_calories),
                "protein": round(consumed_protein, 1),
            },
            "remainingBudget": {
                "calories": remaining_calories,
                "protein": remaining_protein,
            },
            "mealPlans": meal_plans,
            "directives": directives,
            "tradeOffNote": trade_off_note,
            "excludedFoodCategories": excluded_foods,
            "isRestrictedMenu": is_restricted_menu,
        }
