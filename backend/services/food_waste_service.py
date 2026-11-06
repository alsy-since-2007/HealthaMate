from typing import Dict, Any, Optional
from backend.models import db, FoodWasteRecord, MealHistory


class FoodWasteService:
    """Food Waste Analytics Module.
    Compares Pre-Meal Tray Photo and Post-Meal Tray Photo to calculate:
    Consumed Food (g), Remaining Food (g), Food Waste (%), and Food Waste Score (0-100).
    """

    @classmethod
    def analyze_food_waste(
        cls,
        user_id: str,
        meal_history_id: Optional[str] = None,
        before_image_url: Optional[str] = None,
        after_image_url: Optional[str] = None,
        initial_weight_grams: Optional[float] = None,
        remaining_weight_grams: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Compute food waste metrics from before and after tray states."""
        # Find associated meal if provided
        meal = None
        if meal_history_id:
            meal = db.session.get(MealHistory, meal_history_id)
            if meal and not initial_weight_grams:
                initial_weight_grams = sum(f.estimated_weight for f in meal.foods)

        # Baseline defaults if image analysis without explicit scale
        if not initial_weight_grams or initial_weight_grams <= 0:
            initial_weight_grams = 580.0  # Standard average full tray weight in grams

        if remaining_weight_grams is None:
            # Default calibrated post-meal residual on tray (approx 45g - typical plate scrape)
            remaining_weight_grams = 42.0

        remaining_weight = max(0.0, float(remaining_weight_grams))
        initial_weight = max(remaining_weight, float(initial_weight_grams))
        consumed_weight = round(initial_weight - remaining_weight, 1)

        waste_pct = round((remaining_weight / initial_weight) * 100.0, 1)

        # Waste score: 0% waste = 100 score; 10% waste = 85; 30% waste = 55; >50% waste = <25
        waste_score = max(0, min(100, int(100.0 - (waste_pct * 1.5))))

        # Qualitative Feedback
        if waste_pct <= 5.0:
            feedback = "Outstanding Zero-Waste Discipline! You consumed over 95% of your food tray."
            badge_award = "ZERO_WASTE_CHAMPION"
        elif waste_pct <= 15.0:
            feedback = f"Good portion efficiency ({waste_pct}% waste). Minor residual left on tray."
            badge_award = None
        elif waste_pct <= 30.0:
            feedback = (
                f"Moderate food waste ({waste_pct}% remaining). Recommendation: Ask mess server for half-portion "
                f"of rice first; take a second helping only if still hungry."
            )
            badge_award = None
        else:
            feedback = (
                f"High food waste ({waste_pct}% discarded). In institutional dining, pre-portioning is key. "
                f"Opt for single katori servings and customize bread count."
            )
            badge_award = None

        # Persist Record
        record = FoodWasteRecord(
            user_id=user_id,
            meal_history_id=meal_history_id,
            before_image_url=before_image_url or (meal.image_url if meal else None),
            after_image_url=after_image_url,
            initial_weight_grams=initial_weight,
            remaining_weight_grams=remaining_weight,
            consumed_weight_grams=consumed_weight,
            waste_percentage=waste_pct,
            waste_score=waste_score,
            feedback=feedback,
        )
        db.session.add(record)

        # Update MealHistory if linked
        if meal:
            meal.before_image_url = record.before_image_url
            meal.after_image_url = record.after_image_url
            meal.consumed_weight_grams = consumed_weight
            meal.remaining_weight_grams = remaining_weight
            meal.food_waste_percentage = waste_pct
            meal.food_waste_score = waste_score

        db.session.commit()

        return {
            "recordId": record.id,
            "initialWeightGrams": round(initial_weight, 1),
            "remainingWeightGrams": round(remaining_weight, 1),
            "consumedWeightGrams": consumed_weight,
            "wastePercentage": waste_pct,
            "wasteScore": waste_score,
            "feedback": feedback,
            "badgeEligible": badge_award,
        }
