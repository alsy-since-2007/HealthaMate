from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from models import MealHistory, Profile


class HealthAnalysisService:
    """User Health & Historical Analysis Engine (Modules 7 & 8).
    Implements clinical Mifflin-St Jeor equations, goal-based macro targets,
    and rolling multi-period meal telemetry aggregation.
    """

    @classmethod
    def compute_biometrics_and_targets(
        cls,
        age: int,
        gender: str,
        height: float,  # cm
        weight: float,  # kg
        activity_level: str,
        goal_type: str,
    ) -> Dict[str, Any]:
        """Compute clinical BMI, Mifflin-St Jeor BMR, TDEE, and macro targets."""
        # 1. BMI Calculation
        height_m = max(0.5, height / 100.0)
        bmi_raw = weight / (height_m * height_m)
        bmi = round(bmi_raw, 1)

        if bmi < 18.5:
            bmi_cat = "UNDERWEIGHT"
        elif bmi < 25.0:
            bmi_cat = "NORMAL"
        elif bmi < 30.0:
            bmi_cat = "OVERWEIGHT"
        else:
            bmi_cat = "OBESE"

        # 2. BMR Calculation (Mifflin-St Jeor Equation)
        bmr_raw = 10.0 * weight + 6.25 * height - 5.0 * age
        g_upper = gender.upper()
        if g_upper == "MALE":
            bmr_raw += 5.0
        elif g_upper == "FEMALE":
            bmr_raw -= 161.0
        else:
            bmr_raw -= 78.0
        bmr = round(bmr_raw)

        # 3. TDEE with Activity Multipliers
        activity_multipliers = {
            "SEDENTARY": 1.2,
            "LIGHTLY_ACTIVE": 1.375,
            "MODERATELY_ACTIVE": 1.55,
            "VERY_ACTIVE": 1.725,
            "EXTREMELY_ACTIVE": 1.9,
        }
        if activity_level.upper() not in activity_multipliers:
            raise ValueError("A valid activity level is required")
        multiplier = activity_multipliers[activity_level.upper()]
        tdee = round(bmr * multiplier)

        # 4. Target Calories based on Goal
        goal_upper = goal_type.upper()
        if goal_upper == "WEIGHT_LOSS":
            target_calories = max(1200, tdee - 500)
        elif goal_upper in ("FAT_LOSS", "BODY_RECOMPOSITION"):
            target_calories = max(1300, tdee - 400)
        elif goal_upper == "MUSCLE_GAIN":
            target_calories = tdee + 350
        elif goal_upper == "WEIGHT_GAIN":
            target_calories = tdee + 450
        else:
            raise ValueError("A valid health goal is required")

        # 5. Target Protein (g) based on bodyweight and goal
        if goal_upper in ("MUSCLE_GAIN", "FAT_LOSS", "BODY_RECOMPOSITION"):
            protein_factor = 2.0
        elif goal_upper == "WEIGHT_LOSS":
            protein_factor = 1.8
        elif goal_upper == "WEIGHT_GAIN":
            protein_factor = 1.6
        else:
            raise ValueError("A valid health goal is required")
        target_protein = round(weight * protein_factor, 1)

        # 6. Target Fat (25% of calories / 9 kcal/g)
        fat_calories = target_calories * 0.25
        target_fat = round(fat_calories / 9.0, 1)

        # 7. Target Carbohydrates (Remaining calories / 4 kcal/g)
        remaining_cals = max(0.0, target_calories - (target_protein * 4.0 + target_fat * 9.0))
        target_carbs = round(remaining_cals / 4.0, 1)

        # 8. Target Fiber (14g per 1000 kcal)
        target_fiber = min(45.0, max(28.0, round((target_calories / 1000.0) * 14.0, 1)))

        # 9. Health Score (Distance from optimal BMI 22)
        bmi_dev = abs(bmi - 22.0)
        health_score = 95.0 - min(30.0, bmi_dev * 3.5)
        if activity_level.upper() in ("VERY_ACTIVE", "EXTREMELY_ACTIVE"):
            health_score += 5.0
        health_score = int(max(50, min(99, round(health_score))))

        return {
            "bmi": bmi,
            "bmiCategory": bmi_cat,
            "bmr": bmr,
            "tdee": tdee,
            "targetCalories": target_calories,
            "targetProtein": target_protein,
            "targetCarbs": target_carbs,
            "targetFat": target_fat,
            "targetFiber": target_fiber,
            "healthScore": health_score,
        }

    @classmethod
    def get_historical_analysis(cls, user_id: str, days: int = 30) -> Dict[str, Any]:
        """Aggregate meal logs into daily totals, weekly averages, and monthly trends."""
        cutoff_date = datetime.now(timezone.utc) - timedelta(days=days)
        meals = (
            MealHistory.query.filter(
                MealHistory.user_id == user_id,
                MealHistory.created_at >= cutoff_date,
            )
            .order_by(MealHistory.created_at.desc())
            .all()
        )

        total_meals = len(meals)
        if total_meals == 0:
            return {
                "totalMealsLogged": 0,
                "daysTracked": 0,
                "dailyTotals": [],
                "weeklyAverages": {"calories": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0},
                "monthlyAverages": {"calories": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0},
                "recentMeals": [],
            }

        # Group meals by date (YYYY-MM-DD)
        daily_map: Dict[str, Dict[str, Any]] = {}
        for m in meals:
            d_str = m.created_at.strftime("%Y-%m-%d") if m.created_at else "Today"
            if d_str not in daily_map:
                daily_map[d_str] = {
                    "date": d_str,
                    "calories": 0.0,
                    "protein": 0.0,
                    "carbs": 0.0,
                    "fat": 0.0,
                    "fiber": 0.0,
                    "mealCount": 0,
                }
            daily_map[d_str]["calories"] += m.total_calories or 0
            daily_map[d_str]["protein"] += m.total_protein or 0
            daily_map[d_str]["carbs"] += m.total_carbs or 0
            daily_map[d_str]["fat"] += m.total_fat or 0
            daily_map[d_str]["fiber"] += m.total_fiber or 0
            daily_map[d_str]["mealCount"] += 1

        days_count = len(daily_map)
        sum_cals = sum(d["calories"] for d in daily_map.values())
        sum_prot = sum(d["protein"] for d in daily_map.values())
        sum_carbs = sum(d["carbs"] for d in daily_map.values())
        sum_fat = sum(d["fat"] for d in daily_map.values())
        sum_fiber = sum(d["fiber"] for d in daily_map.values())

        avg_daily = {
            "calories": round(sum_cals / days_count) if days_count else 0,
            "protein": round(sum_prot / days_count, 1) if days_count else 0.0,
            "carbs": round(sum_carbs / days_count, 1) if days_count else 0.0,
            "fat": round(sum_fat / days_count, 1) if days_count else 0.0,
            "fiber": round(sum_fiber / days_count, 1) if days_count else 0.0,
        }

        # Calculate weekly averages (last 7 days)
        last_7_days = list(daily_map.values())[:7]
        l7_count = len(last_7_days) or 1
        weekly_averages = {
            "calories": round(sum(d["calories"] for d in last_7_days) / l7_count),
            "protein": round(sum(d["protein"] for d in last_7_days) / l7_count, 1),
            "carbs": round(sum(d["carbs"] for d in last_7_days) / l7_count, 1),
            "fat": round(sum(d["fat"] for d in last_7_days) / l7_count, 1),
            "fiber": round(sum(d["fiber"] for d in last_7_days) / l7_count, 1),
        }

        # Format daily totals array
        daily_totals = [
            {
                "date": d["date"],
                "calories": round(d["calories"]),
                "protein": round(d["protein"], 1),
                "carbs": round(d["carbs"], 1),
                "fat": round(d["fat"], 1),
                "fiber": round(d["fiber"], 1),
                "mealCount": d["mealCount"],
            }
            for d in daily_map.values()
        ]

        return {
            "totalMealsLogged": total_meals,
            "daysTracked": days_count,
            "dailyTotals": daily_totals,
            "weeklyAverages": weekly_averages,
            "monthlyAverages": avg_daily,
            "recentMeals": [m.to_dict() for m in meals[:10]],
        }
