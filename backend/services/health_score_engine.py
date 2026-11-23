import json
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from models import db, HealthScoreLog, MealScoreLog, Profile, MealHistory, HydrationLog
from utils.numeric import safe_float


class HealthScoreEngine:
    """HealthMate Health Score (0-100) and Meal Score (0-100) Engine.
    Evaluates nutritional quality, macro adherence, micronutrient density,
    meal diversity, timing, hydration, and goal alignment.
    """

    @classmethod
    def evaluate_meal_score(
        cls,
        meal_macros: Dict[str, Any],
        profile: Profile,
        meal_type: str = "LUNCH",
        dish_categories: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Compute 0-100 score for a single meal with badges and feedback."""
        macro_values = {
            key: safe_float(meal_macros.get(key))
            for key in ("calories", "protein", "carbs", "fat", "fiber")
        }
        if any(value is None for value in macro_values.values()):
            raise ValueError("Complete meal nutrition data is required to score a meal")
        calories = macro_values["calories"]
        protein = macro_values["protein"]
        carbs = macro_values["carbs"]
        fat = macro_values["fat"]
        fiber = macro_values["fiber"]
        categories = [c.lower() for c in (dish_categories or [])]

        score = 80
        reasons = []

        # 1. Protein check
        if profile.target_protein is None or profile.target_carbs is None:
            raise ValueError("Completed profile nutrition targets are required to score a meal")

        target_meal_protein = profile.target_protein / 3.0
        if protein >= target_meal_protein * 0.9:
            score += 8
            reasons.append("Good Protein ✅")
        elif protein < target_meal_protein * 0.5:
            score -= 8
            reasons.append("Low Protein ⚠️")

        # 2. Fiber check
        if fiber >= 8.0 or "salad" in categories or "vegetable" in categories:
            score += 6
            reasons.append("Good Fiber ✅")
        else:
            score -= 4
            reasons.append("Low Fiber ⚠️")

        # 3. Carbohydrate and Glycemic balance
        target_meal_carbs = profile.target_carbs / 3.0
        if carbs > target_meal_carbs * 1.3:
            score -= 6
            reasons.append("High Carbs ⚠️")
        elif carbs <= target_meal_carbs * 1.1:
            score += 4
            reasons.append("Controlled Carbs ✅")

        # 4. Diversity check
        unique_cats = set(categories)
        if len(unique_cats) >= 4:
            score += 5
            reasons.append("Diverse Tray 🥗")

        # 5. Goal Alignment check
        goal = (profile.goal_type or "").upper()
        if goal in ("WEIGHT_LOSS", "FAT_LOSS"):
            if calories > 800:
                score -= 8
                reasons.append("High Calorie Load for Cut ⚠️")
            else:
                score += 4
                reasons.append("Calorie-Deficit Aligned ✅")
        elif goal in ("MUSCLE_GAIN", "LEAN_BULK"):
            if protein >= 25.0:
                score += 5
                reasons.append("Hypertrophy Aligned 💪")

        final_score = max(40, min(99, score))
        feedback = f"{meal_type.title()} Score: {final_score}/100. " + " ".join(reasons)

        return {
            "score": final_score,
            "mealType": meal_type,
            "reasons": reasons,
            "feedback": feedback,
        }

    @classmethod
    def evaluate_daily_health_score(
        cls,
        user_id: str,
        profile: Profile,
        date_str: Optional[str] = None,
        persist: bool = True,
    ) -> Optional[Dict[str, Any]]:
        """Compute comprehensive daily 0-100 Health Score across all lifestyle dimensions."""
        if not date_str:
            date_str = datetime.now().strftime("%Y-%m-%d")

        if not profile.onboarding_complete:
            return None

        # Query all meals on date
        today_start = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        today_end = today_start + datetime.resolution * 86399999999

        meals = MealHistory.query.filter(
            MealHistory.user_id == user_id,
            MealHistory.created_at >= today_start,
            MealHistory.created_at <= today_end,
        ).all()

        def sum_meal_field(field_name: str) -> Optional[float]:
            values = [safe_float(getattr(meal, field_name, None)) for meal in meals]
            if not values or any(value is None for value in values):
                return None
            return sum(value for value in values if value is not None)

        total_cals = sum_meal_field("total_calories")
        total_prot = sum_meal_field("total_protein")
        total_carbs = sum_meal_field("total_carbs")
        total_fat = sum_meal_field("total_fat")
        total_fiber = sum_meal_field("total_fiber")

        hydro = HydrationLog.query.filter_by(user_id=user_id, date=date_str).first()
        if not meals and not hydro:
            return None

        calorie_score = None
        protein_score = None
        fiber_score = None
        diversity_score = None
        timing_score = None
        hydration_score = None
        goal_score = None
        cal_target = safe_float(profile.target_calories)
        prot_target = safe_float(profile.target_protein)
        fiber_target = safe_float(profile.target_fiber)

        if (
            meals
            and total_cals is not None
            and total_prot is not None
            and total_fiber is not None
            and cal_target is not None
            and prot_target is not None
            and fiber_target is not None
            and cal_target > 0
            and prot_target > 0
            and fiber_target > 0
        ):
            cal_deviation = abs(total_cals - cal_target) / cal_target
            calorie_score = max(0, round(100 * (1 - cal_deviation)))
            protein_score = max(0, min(100, round(total_prot / prot_target * 100)))
            fiber_score = max(0, min(100, round(total_fiber / fiber_target * 100)))

            food_categories = {
                food.generic_class
                for meal in meals
                for food in meal.foods
                if food.generic_class
            }
            diversity_score = min(100, len(food_categories) * 20)
            timing_score = min(100, len(meals) * 30)
            goal_score = round((calorie_score + protein_score) / 2)

        water_target = safe_float(profile.water_intake_target)
        water_amount = safe_float(hydro.amount_ml) if hydro else None
        if hydro and water_target and water_amount is not None and water_target > 0:
            hydration_score = max(
                0,
                min(100, round(water_amount / water_target * 100)),
            )

        weighted_scores = [
            (calorie_score, 0.25),
            (protein_score, 0.25),
            (fiber_score, 0.15),
            (diversity_score, 0.15),
            (hydration_score, 0.10),
            (timing_score, 0.10),
        ]
        available_scores = [(score, weight) for score, weight in weighted_scores if score is not None]
        total_weight = sum(weight for _, weight in available_scores)
        if not total_weight:
            return None
        overall_score = round(sum(score * weight for score, weight in available_scores) / total_weight)

        suggestions = []
        if protein_score is not None and protein_score < 100 and total_prot is not None and prot_target is not None:
            suggestions.append(f"Logged protein is {round(total_prot)}g of your {round(prot_target)}g target.")
        if fiber_score is not None and fiber_score < 100 and total_fiber is not None and fiber_target is not None:
            suggestions.append(f"Logged fiber is {round(total_fiber)}g of your {round(fiber_target)}g target.")
        if hydration_score is not None and hydration_score < 100 and water_amount is not None and water_target is not None:
            suggestions.append(f"Logged water is {round(water_amount)}ml of your {round(water_target)}ml target.")

        measured = []
        if calorie_score is not None and total_cals is not None and total_prot is not None and total_fiber is not None:
            measured.append(f"Calories: {round(total_cals)}/{round(cal_target)} kcal")
            measured.append(f"Protein: {round(total_prot)}g/{round(prot_target)}g")
            measured.append(f"Fiber: {round(total_fiber)}g/{round(fiber_target)}g")
        if hydration_score is not None and water_amount is not None and water_target is not None:
            measured.append(f"Water: {round(water_amount)}ml/{round(water_target)}ml")
        explanation = f"Score based on recorded data: {', '.join(measured)}."

        if persist:
            # Check if record exists for date
            log = HealthScoreLog.query.filter_by(user_id=user_id, date=date_str).first()
            if not log:
                log = HealthScoreLog(user_id=user_id, date=date_str)
                db.session.add(log)

            log.overall_score = overall_score
            log.calorie_score = calorie_score
            log.protein_score = protein_score
            log.fiber_score = fiber_score
            log.diversity_score = diversity_score
            log.timing_score = timing_score
            log.hydration_score = hydration_score
            log.goal_alignment_score = goal_score
            log.explanation = explanation
            log.improvement_suggestions = json.dumps(suggestions)
            db.session.commit()

        return {
            "date": date_str,
            "overallScore": overall_score,
            "subscores": {
                "calories": calorie_score,
                "protein": protein_score,
                "fiber": fiber_score,
                "diversity": diversity_score,
                "timing": timing_score,
                "hydration": hydration_score,
                "goalAlignment": goal_score,
            },
            "explanation": explanation,
            "improvementSuggestions": suggestions,
        }
