from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from models import (
    db,
    User,
    Profile,
    MonthlyMenu,
    MenuDay,
    MenuMeal,
    MenuMealItem,
    MealHistory,
    Recommendation,
)


class RecommendationService:
    """Personalized Recommendation Engine (Module 10).
    The intelligence core of HealthMate.
    Analyzes current meal, daily macro totals, historical averages, clinical conditions,
    allergies, user goals, and cross-references upcoming mess menus to deliver multi-tiered,
    actionable nutritional recommendations.
    """

    DAYS_OF_WEEK = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]

    @classmethod
    def get_tomorrow_day_of_week(cls) -> str:
        """Get uppercase tomorrow day name (e.g., 'TUESDAY')."""
        tomorrow_idx = (datetime.now().weekday() + 1) % 7
        return cls.DAYS_OF_WEEK[tomorrow_idx]

    @classmethod
    def get_upcoming_protein_dishes(cls, target_day: Optional[str] = None) -> List[str]:
        """Look up scheduled high-protein dishes in tomorrow's or upcoming mess menu."""
        day_name = (target_day or cls.get_tomorrow_day_of_week()).upper()
        active_menu = MonthlyMenu.query.filter_by(is_active=True).first()
        if not active_menu:
            return []

        mday = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=day_name).first()
        if not mday:
            return []

        high_protein_items = []
        for meal in mday.meals:
            for item in meal.items:
                food = item.food_item
                if food:
                    if food.category in ("Paneer", "Non-Veg", "Dal") or food.protein >= 8.0:
                        high_protein_items.append(f"{food.name} ({meal.meal_type.title()})")

        return high_protein_items

    @classmethod
    def generate_recommendations(
        cls,
        user_id: str,
        current_meal_macros: Optional[Dict[str, Any]] = None,
        persist: bool = True,
    ) -> List[Dict[str, Any]]:
        """Synthesize deep personalized dietary recommendations for the user."""
        user = db.session.get(User, user_id)
        if not user:
            return []

        profile = user.profile
        if not profile:
            from services.user_profile_service import UserProfileService
            profile = UserProfileService.get_or_create_profile(user_id)
        if (
            not profile.onboarding_complete
            or profile.target_protein is None
            or profile.target_calories is None
            or profile.goal_type is None
        ):
            return []

        # 1. Calculate today's consumed macros from meal history
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        today_meals = MealHistory.query.filter(
            MealHistory.user_id == user_id,
            MealHistory.created_at >= today_start,
        ).all()
        if not today_meals and not current_meal_macros:
            return []

        today_cals = sum(m.total_calories for m in today_meals)
        today_prot = sum(m.total_protein for m in today_meals)
        today_carbs = sum(m.total_carbs for m in today_meals)
        today_fat = sum(m.total_fat for m in today_meals)
        today_fiber = sum(m.total_fiber for m in today_meals)

        # Add current meal if passed in
        if current_meal_macros:
            today_cals += float(current_meal_macros.get("calories", 0))
            today_prot += float(current_meal_macros.get("protein", 0))
            today_carbs += float(current_meal_macros.get("carbs", 0))
            today_fat += float(current_meal_macros.get("fat", 0))
            today_fiber += float(current_meal_macros.get("fiber", 0))

        recommendations: List[Dict[str, Any]] = []
        tomorrow_day = cls.get_tomorrow_day_of_week()
        tomorrow_protein_dishes = cls.get_upcoming_protein_dishes(tomorrow_day)

        # --- A. PROTEIN GAP & MULTI-OPTION RECOMMENDATION ---
        protein_gap = profile.target_protein - today_prot
        if protein_gap > 20:
            suggested_dish = tomorrow_protein_dishes[0] if tomorrow_protein_dishes else "a protein-rich dish on the published menu"
            rec_text = (
                f"You are currently {round(protein_gap)}g short of your daily protein target "
                f"({round(today_prot)}g consumed / {round(profile.target_protein)}g target).\n\n"
                f"Actionable Options:\n"
                f"• Option 1: Add one extra serving of {suggested_dish} on tomorrow's ({tomorrow_day}) menu.\n"
                f"• Option 2: Consume two boiled eggs or a bowl of roasted chana in the evening.\n"
                f"• Option 3: Reduce rice quantity by 25% and increase dal intake by one serving."
            )
            recommendations.append({
                "title": f"Protein Gap: {round(protein_gap)}g Remaining",
                "message": rec_text,
                "category": "PROTEIN_DEFICIT",
                "priority": "HIGH",
                "actionText": "Adjust Tomorrow's Tray",
            })

        # --- B. CALORIE DEFICIT / SURPLUS INTELLIGENCE ---
        cal_diff = today_cals - profile.target_calories
        goal = profile.goal_type.upper()

        if goal in ("WEIGHT_LOSS", "FAT_LOSS"):
            if cal_diff > 200:
                recommendations.append({
                    "title": f"Calorie Surplus Notice (+{round(cal_diff)} kcal)",
                    "message": (
                        f"Your daily target is {round(profile.target_calories)} kcal. "
                        f"Current intake is {round(today_cals)} kcal (+{round(cal_diff)} kcal surplus). "
                        f"Recommendation: Skip dessert tonight and replace one roti with fresh cucumber-carrot salad."
                    ),
                    "category": "CALORIE_ALERT",
                    "priority": "HIGH",
                    "actionText": "Adjust Tray",
                })
            elif cal_diff < -650:
                recommendations.append({
                    "title": f"Under-Fueling Warning ({round(abs(cal_diff))} kcal deficit)",
                    "message": (
                        f"You have consumed only {round(today_cals)} kcal of your {round(profile.target_calories)} kcal target. "
                        f"Excessive caloric deficits trigger metabolic slowdown and muscle catabolism. Ensure a balanced meal."
                    ),
                    "category": "CALORIE_ALERT",
                    "priority": "NORMAL",
                })
        elif goal in ("MUSCLE_GAIN", "WEIGHT_GAIN"):
            if cal_diff < -400:
                recommendations.append({
                    "title": "Calorie Deficit Warning for Hypertrophy",
                    "message": (
                        f"You are currently {round(abs(cal_diff))} kcal below your muscle-gain target of "
                        f"{round(profile.target_calories)} kcal. Include an extra serving of paneer/curd and an extra phulka at dinner."
                    ),
                    "category": "CALORIE_ALERT",
                    "priority": "HIGH",
                    "actionText": "Add Protein Dish",
                })

        # --- C. MEDICAL CONDITIONS REASONING ---
        conditions = [c.name.lower() for c in profile.conditions]

        # 1. Diabetes / PCOS / Insulin Sensitivity
        if any(c in conditions for c in ["diabetes", "pcos", "insulin resistance", "diabetic"]):
            if today_carbs > (profile.target_carbs * 0.85):
                recommendations.append({
                    "title": "Glycemic Load Alert (PCOS & Blood Sugar Care)",
                    "message": (
                        f"Carbohydrate intake has reached {round(today_carbs)}g. "
                        f"Avoid simple sugar desserts (Gulab Jamun/Kheer) tonight. "
                        f"Eat your green cucumber-carrot salad first to slow gastric glucose absorption."
                    ),
                    "category": "MEDICAL_CAUTION",
                    "priority": "HIGH",
                })

        # 2. Hypertension / High Blood Pressure
        if any(c in conditions for c in ["hypertension", "blood pressure", "high bp"]):
            recommendations.append({
                "title": "Sodium Control Recommendation",
                "message": (
                    "To support cardiovascular health, avoid extra table salt, "
                    "commercial pickles, and fried papad from the mess condiment counter today."
                ),
                "category": "MEDICAL_CAUTION",
                "priority": "NORMAL",
            })

        # 3. High Cholesterol / Lipid Profile
        if any(c in conditions for c in ["cholesterol", "lipid", "heart", "cardiac"]):
            recommendations.append({
                "title": "Lipid Health & Saturated Fat Guidance",
                "message": (
                    "Choose plain tawa roti (phulka) without butter brush and favor yellow lentil dals "
                    "(Dal Tadka, Moong Dal) over heavy cream-based gravies."
                ),
                "category": "MEDICAL_CAUTION",
                "priority": "NORMAL",
            })

        # --- D. ALLERGY CROSS-REFERENCE WITH TODAY'S MESS MENU ---
        if profile.allergies:
            allergen_names = [a.name.lower() for a in profile.allergies]
            active_menu = MonthlyMenu.query.filter_by(is_active=True).first()
            if active_menu:
                dow = cls.DAYS_OF_WEEK[datetime.now().weekday()]
                mday = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=dow).first()
                if mday:
                    flagged = []
                    for meal in mday.meals:
                        for it in meal.items:
                            f_name = it.food_item.name.lower()
                            f_desc = (it.food_item.description or "").lower()
                            for alg in allergen_names:
                                if alg in f_name or alg in f_desc:
                                    flagged.append(f"{it.food_item.name} ({meal.meal_type})")
                    if flagged:
                        recommendations.append({
                            "title": "Allergen Warning for Today's Mess Menu",
                            "message": (
                                f"Caution: Today's schedule features items flagged for your allergies: "
                                f"{', '.join(flagged[:3])}. Inform mess staff for safe substitutes."
                            ),
                            "category": "MEDICAL_CAUTION",
                            "priority": "HIGH",
                        })

        # --- E. FIBER DEFICIT ---
        fiber_gap = profile.target_fiber - today_fiber
        if fiber_gap > 8:
            recommendations.append({
                "title": f"Fiber Intake Gap ({round(today_fiber)}g / {round(profile.target_fiber)}g target)",
                "message": (
                    f"Your digestive health requires {round(fiber_gap)}g more dietary fiber today. "
                    f"Ensure you request a full katori of sprouted moong or fresh green salad at dinner."
                ),
                "category": "MENU_TIP",
                "priority": "NORMAL",
            })

        # --- F. HYDRATION REMINDER ---
        water_target = profile.water_intake_target
        if water_target is not None and water_target > 0:
            recommendations.append({
                "title": f"Hydration Target ({round(water_target)} ml)",
                "message": (
                    f"Sambalpur academic campus climate requires sustained hydration. "
                    f"Target at least {round(water_target / 1000.0, 1)}L of water daily. "
                    f"Drink a glass of water 20 minutes prior to meals."
                ),
                "category": "HYDRATION",
                "priority": "LOW",
            })

        # Persist recommendations to database if requested
        if persist:
            # Delete old unread recommendations
            Recommendation.query.filter_by(user_id=user_id, is_read=False).delete()
            for rec in recommendations:
                db_rec = Recommendation(
                    user_id=user_id,
                    title=rec["title"],
                    message=rec["message"],
                    category=rec.get("category", "MENU_TIP"),
                    priority=rec.get("priority", "NORMAL"),
                    action_text=rec.get("actionText"),
                )
                db.session.add(db_rec)
            db.session.commit()

        return recommendations
