import json
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from backend.models import db, HealthScoreLog, MealScoreLog, Profile, MealHistory, HydrationLog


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
        calories = float(meal_macros.get("calories", 0))
        protein = float(meal_macros.get("protein", 0))
        carbs = float(meal_macros.get("carbs", 0))
        fat = float(meal_macros.get("fat", 0))
        fiber = float(meal_macros.get("fiber", 0))
        categories = [c.lower() for c in (dish_categories or [])]

        score = 80
        reasons = []

        # 1. Protein check
        target_meal_protein = (profile.target_protein or 120.0) / 3.0  # Approx per main meal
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
        target_meal_carbs = (profile.target_carbs or 300.0) / 3.0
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
        goal = (profile.goal_type or "MAINTENANCE").upper()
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
    ) -> Dict[str, Any]:
        """Compute comprehensive daily 0-100 Health Score across all lifestyle dimensions."""
        if not date_str:
            date_str = datetime.now().strftime("%Y-%m-%d")

        # Query all meals on date
        today_start = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        today_end = today_start + datetime.resolution * 86399999999

        meals = MealHistory.query.filter(
            MealHistory.user_id == user_id,
            MealHistory.created_at >= today_start,
            MealHistory.created_at <= today_end,
        ).all()

        total_cals = sum(m.total_calories for m in meals)
        total_prot = sum(m.total_protein for m in meals)
        total_carbs = sum(m.total_carbs for m in meals)
        total_fat = sum(m.total_fat for m in meals)
        total_fiber = sum(m.total_fiber for m in meals)

        # 1. Calorie Subscore (20 pts max)
        cal_target = profile.target_calories or 2200.0
        cal_dev = abs(total_cals - cal_target)
        if cal_dev <= 150:
            cal_score = 95
        elif cal_dev <= 350:
            cal_score = 80
        elif cal_dev <= 600:
            cal_score = 65
        else:
            cal_score = 50

        # 2. Protein Subscore (20 pts max)
        prot_target = profile.target_protein or 120.0
        prot_ratio = (total_prot / prot_target) if prot_target > 0 else 1.0
        if prot_ratio >= 0.95:
            prot_score = 98
        elif prot_ratio >= 0.80:
            prot_score = 85
        elif prot_ratio >= 0.65:
            prot_score = 70
        else:
            prot_score = 55

        # 3. Fiber Subscore (15 pts max)
        fiber_target = profile.target_fiber or 32.0
        fiber_ratio = (total_fiber / fiber_target) if fiber_target > 0 else 1.0
        fiber_score = min(98, max(50, int(fiber_ratio * 95)))

        # 4. Diversity Subscore (15 pts max)
        food_categories = set()
        for m in meals:
            for f in m.foods:
                food_categories.add(f.generic_class or "Dish")
        diversity_count = len(food_categories)
        diversity_score = 95 if diversity_count >= 5 else (80 if diversity_count >= 3 else 65)

        # 5. Timing Subscore (10 pts max)
        timing_score = 90 if len(meals) >= 3 else 75

        # 6. Hydration Subscore (10 pts max)
        hydro = HydrationLog.query.filter_by(user_id=user_id, date=date_str).first()
        hydro_ml = hydro.amount_ml if hydro else 2200.0
        hydro_target = profile.water_intake_target or 3000.0
        hydro_score = min(98, max(50, int((hydro_ml / hydro_target) * 95)))

        # 7. Goal Alignment Subscore (10 pts max)
        goal_score = int((cal_score * 0.5) + (prot_score * 0.5))

        # Overall Weighted Score (0 - 100)
        overall_score = round(
            cal_score * 0.25
            + prot_score * 0.25
            + fiber_score * 0.15
            + diversity_score * 0.15
            + hydro_score * 0.10
            + timing_score * 0.10
        )
        overall_score = max(45, min(99, overall_score))

        # Improvement suggestions
        suggestions = []
        if prot_score < 80:
            suggestions.append(f"Add extra katori of Dal or Paneer to bridge the remaining {round(max(0, prot_target - total_prot))}g protein deficit.")
        if fiber_score < 80:
            suggestions.append("Incorporate fresh sliced cucumber-carrot salad and sprouted moong at dinner.")
        if hydro_score < 80:
            suggestions.append(f"Hydration is below optimal. Drink an extra 500ml of water before study hours.")
        if not suggestions:
            suggestions.append("Excellent nutritional discipline today! Maintain this balanced macro intake.")

        explanation = (
            f"Overall Health Score is {overall_score}/100. "
            f"Calories: {round(total_cals)}/{round(cal_target)} kcal ({cal_score}%), "
            f"Protein: {round(total_prot)}g/{round(prot_target)}g ({prot_score}%), "
            f"Fiber: {round(total_fiber)}g ({fiber_score}%)."
        )

        if persist:
            # Check if record exists for date
            log = HealthScoreLog.query.filter_by(user_id=user_id, date=date_str).first()
            if not log:
                log = HealthScoreLog(user_id=user_id, date=date_str)
                db.session.add(log)

            log.overall_score = overall_score
            log.calorie_score = cal_score
            log.protein_score = prot_score
            log.fiber_score = fiber_score
            log.diversity_score = diversity_score
            log.timing_score = timing_score
            log.hydration_score = hydro_score
            log.goal_alignment_score = goal_score
            log.explanation = explanation
            log.improvement_suggestions = json.dumps(suggestions)
            db.session.commit()

        return {
            "date": date_str,
            "overallScore": overall_score,
            "subscores": {
                "calories": cal_score,
                "protein": prot_score,
                "fiber": fiber_score,
                "diversity": diversity_score,
                "timing": timing_score,
                "hydration": hydro_score,
                "goalAlignment": goal_score,
            },
            "explanation": explanation,
            "improvementSuggestions": suggestions,
        }
