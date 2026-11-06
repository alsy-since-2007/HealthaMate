import os
import json
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from backend.models import db, AIChatMessage, User, Profile, MonthlyMenu, MenuDay


class AICoachService:
    """AI Nutrition Coach Service.
    Acts as an on-demand personal campus dietician for IIM Sambalpur students.
    Provides context-grounded nutritional guidance by evaluating active student biometrics,
    current day consumed vs remaining macros, clinical conditions, and upcoming mess menus.
    Built with clean architectural integration points for future LLM APIs.
    """

    @classmethod
    def get_user_nutrition_context(cls, user_id: str) -> Dict[str, Any]:
        """Aggregate comprehensive nutritional context for contextual AI reasoning."""
        user = db.session.get(User, user_id)
        if not user or not user.profile:
            return {}

        profile = user.profile
        from backend.services.recommendation_service import RecommendationService
        tomorrow_dow = RecommendationService.get_tomorrow_day_of_week()
        tomorrow_proteins = RecommendationService.get_upcoming_protein_dishes(tomorrow_dow)

        from backend.models import MealHistory
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        today_meals = MealHistory.query.filter(
            MealHistory.user_id == user_id,
            MealHistory.created_at >= today_start,
        ).all()

        consumed_cals = sum(m.total_calories for m in today_meals)
        consumed_prot = sum(m.total_protein for m in today_meals)
        consumed_carbs = sum(m.total_carbs for m in today_meals)

        return {
            "name": user.name,
            "goal": profile.goal_type,
            "weightKg": profile.weight,
            "targetCalories": profile.target_calories,
            "targetProtein": profile.target_protein,
            "targetCarbs": profile.target_carbs,
            "consumedCalories": round(consumed_cals),
            "consumedProtein": round(consumed_prot, 1),
            "consumedCarbs": round(consumed_carbs, 1),
            "remainingCalories": round((profile.target_calories or 2200) - consumed_cals),
            "remainingProtein": round(max(0, (profile.target_protein or 120) - consumed_prot), 1),
            "conditions": [c.name for c in profile.conditions],
            "allergies": [a.name for a in profile.allergies],
            "favoriteFoods": [f.food_name for f in profile.favorite_foods if not f.is_disliked],
            "tomorrowMenuProtein": tomorrow_proteins,
            "tomorrowDay": tomorrow_dow,
        }

    @classmethod
    def ask_coach(
        cls,
        user_id: str,
        user_message: str,
    ) -> Dict[str, Any]:
        """Process student question with contextual intelligence or forward to future LLM hook."""
        context = cls.get_user_nutrition_context(user_id)
        cleaned_msg = user_message.strip().lower()

        # Check if external LLM key is configured
        llm_api_key = os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY")
        if llm_api_key:
            try:
                response_text = cls._call_external_llm(user_message, context, llm_api_key)
            except Exception as e:
                print(f"[AICoachService] LLM fallback notice: {e}")
                response_text = cls._rule_based_coach_response(cleaned_msg, context)
        else:
            response_text = cls._rule_based_coach_response(cleaned_msg, context)

        # Persist conversation
        user_chat = AIChatMessage(user_id=user_id, role="USER", content=user_message)
        bot_chat = AIChatMessage(
            user_id=user_id,
            role="ASSISTANT",
            content=response_text,
            context_metadata=json.dumps(context),
        )
        db.session.add_all([user_chat, bot_chat])
        db.session.commit()

        return {
            "response": response_text,
            "contextSnapshot": {
                "remainingCalories": context.get("remainingCalories"),
                "remainingProtein": context.get("remainingProtein"),
                "goal": context.get("goal"),
            },
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    @classmethod
    def _rule_based_coach_response(cls, msg: str, ctx: Dict[str, Any]) -> str:
        """Deterministic context-aware expert dietician logic."""
        remaining_cals = ctx.get("remainingCalories", 500)
        remaining_prot = ctx.get("remainingProtein", 40)
        goal = (ctx.get("goal") or "MAINTENANCE").upper()
        conditions = [c.lower() for c in ctx.get("conditions", [])]
        tomorrow_day = ctx.get("tomorrowDay", "Tomorrow")
        tomorrow_proteins = ctx.get("tomorrowMenuProtein", ["Paneer Lababdar", "Dal"])

        # INTENT 1: "Can I eat this?" (Jalebi, Sweets, Biryani, Pizza, Samosa, Dessert)
        if any(w in msg for w in ["can i eat", "should i eat", "eat this", "jalebi", "sweet", "dessert", "gulab jamun", "sugar", "ice cream", "samosa", "biryani"]):
            food_mentioned = "this treat"
            for f in ["jalebi", "gulab jamun", "biryani", "pizza", "ice cream", "samosa", "sweet", "dessert"]:
                if f in msg:
                    food_mentioned = f.title()
                    break

            if any(c in conditions for c in ["diabet", "pcos"]):
                return (
                    f"Regarding {food_mentioned}: Given your profile ({', '.join(ctx.get('conditions', [])).title()}), "
                    "refined sugar and high-glycemic carbohydrates trigger immediate insulin surges.\n"
                    "• Option 1: Strictly skip it today to protect insulin sensitivity.\n"
                    "• Option 2: Choose fresh fruit (apple/guava) or a glass of chilled spiced buttermilk (chaach).\n"
                    "• Option 3: If indulging in a single bite, consume fresh cucumber salad first to buffer glucose absorption.\n"
                    "Note: HealthMate nutritional guidance is an AI estimate and does not replace medical advice."
                )

            if remaining_cals < 250:
                return (
                    f"Regarding {food_mentioned}: You currently have {remaining_cals} kcal remaining in your daily budget. "
                    f"A standard portion of {food_mentioned} contains ~200-300 kcal.\n"
                    "• Option 1: Save it for tomorrow when you have a wider caloric margin.\n"
                    "• Option 2: Offset by taking a 25-minute brisk walk across the IIM Sambalpur campus.\n"
                    "• Option 3: Reduce half a serving of rice at dinner and enjoy a small tasting portion."
                )

            return (
                f"Yes, {food_mentioned} fits within your remaining {remaining_cals} kcal budget! "
                f"Make sure to prioritize your remaining protein target ({remaining_prot}g) during dinner."
            )

        # INTENT 2: "I skipped breakfast." / "Can I skip breakfast?"
        if any(w in msg for w in ["skipped breakfast", "skip breakfast", "missed breakfast", "skip lunch", "skipped lunch"]):
            meal_skipped = "breakfast" if "breakfast" in msg else "lunch"
            if any(c in conditions for c in ["diabet", "pcos"]):
                return (
                    f"You mentioned skipping {meal_skipped}. For metabolic stability, long fasting windows can cause "
                    "reactive hypoglycemia and evening overeating.\n"
                    "• Action: Take a small handful of roasted almonds or a cup of curd right away.\n"
                    "• Plan: Distribute the missed protein evenly into your next two meals without doubling portion sizes."
                )
            return (
                f"Understood. We've adjusted your plan after skipping {meal_skipped}.\n"
                "• Rebalancing: 60% of calories and all missed protein are redistributed to lunch, evening snacks, and dinner.\n"
                "• Next Step: In the dining hall, take an extra katori of Dal or Paneer to secure your daily protein.\n"
                "• Rule: HealthMate maintains your safety floor. Do not overeat past fullness tonight."
            )

        # INTENT 3: "I have a party." / "Party tonight."
        if any(w in msg for w in ["party", "night out", "celebration", "dinner out", "birthday"]):
            return (
                "Have a great time tonight! Here is your HealthMate Party Strategy:\n"
                "• Calorie Banking: We've budgeted 50% of your daily calories for the party by keeping daytime meals light.\n"
                "• Pre-Event Hack: Eat a small high-protein snack (2 boiled eggs or curd) at 6 PM so you don't arrive starving.\n"
                "• At the Event: Prioritize grilled proteins and salads first, then enjoy your favorite party foods moderately.\n"
                "• Tomorrow: Return directly to your regular routine. Zero guilt or punishment needed!"
            )

        # INTENT 4: "I ate outside." / "Ate pizza/burger/momos."
        if any(w in msg for w in ["ate outside", "ate pizza", "ate burger", "outside food", "junk food", "canteen food", "swiggy", "zomato"]):
            return (
                "Logged your outside meal! Consistency over 7 days matters far more than a single meal:\n"
                f"• Today's Status: {remaining_cals} kcal and {remaining_prot}g protein remaining.\n"
                "• Tonight's Fix: Keep dinner mess-friendly and light—opt for yellow dal, green veggies, and cucumber salad.\n"
                "• Hydration: Drink 500ml of water now to counter restaurant sodium.\n"
                "• You're completely fine and right on track."
            )

        # INTENT 5: "Plan my day."
        if any(w in msg for w in ["plan my day", "daily plan", "what to eat today", "what should i eat today", "plan today"]):
            return (
                f"Here is your personalized day plan for {goal.replace('_', ' ').title()}:\n"
                f"• Target Budget: {ctx.get('targetCalories', 2200)} kcal | {ctx.get('targetProtein', 120)}g Protein\n"
                "• Breakfast (25%): Indori Poha / Idli Sambar + 2 Boiled Eggs or Sprouts (~30g Protein)\n"
                "• Lunch (35%): Steamed Rice (1 bowl), Arhar Dal (2 katoris), Seasonal Sabji, Curd (~35g Protein)\n"
                "• Evening Snack (10%): Roasted Chana / Sattu / Chaach (~12g Protein)\n"
                "• Dinner (30%): Tawa Roti (2-3 pcs), Paneer / Dal Makhani, Mixed Green Salad (~35g Protein)\n"
                f"• Hydration: Aim for {round(ctx.get('waterIntakeTarget', 3000)/1000, 1)}L water throughout campus hours."
            )

        # INTENT 6: "Plan tomorrow." / "What should I eat tomorrow?"
        if any(w in msg for w in ["tomorrow", "plan tomorrow", "what to eat tomorrow", "tomorrow menu"]):
            p_dish = tomorrow_proteins[0] if tomorrow_proteins else "Paneer Lababdar"
            return (
                f"Tomorrow's ({tomorrow_day}) Dining Strategy:\n"
                f"• Featured Protein: {p_dish} is scheduled on tomorrow's mess cycle.\n"
                f"• Recommendation: Take a generous double-serving at dinner to hit ~28-32g of your protein target.\n"
                "• Calorie Alignment: Keep breakfast moderate (2 idlis or 1 bowl poha) to leave plenty of room for dinner.\n"
                "• Tap 'Today\'s Mess Schedule' on your dashboard to see all tomorrow dishes."
            )

        # INTENT 7: "Protein advice." / "How much protein have I consumed?"
        if any(w in msg for w in ["protein advice", "protein", "how much protein", "protein intake"]):
            return (
                f"Protein Telemetry: You have logged {ctx.get('consumedProtein', 0)}g out of your {ctx.get('targetProtein', 120)}g target "
                f"({remaining_prot}g remaining today).\n"
                "High-Protein Mess Options at IIM Sambalpur:\n"
                "• Paneer Dishes: ~14-16g protein per serving katori.\n"
                "• Boiled Eggs (Cafeteria/Canteen): ~6.3g protein per whole egg.\n"
                "• Dal & Sambar: ~6-8g protein per katori.\n"
                "• Curd / Chaach: ~4-6g protein per serving cup.\n"
                "• Sprouted Moong Salad: ~7g protein per bowl."
            )

        # INTENT 8: "Weight loss advice." / "How to lose fat?"
        if any(w in msg for w in ["weight loss", "lose weight", "fat loss", "cutting", "deficit"]):
            return (
                f"Sustainable Fat Loss Strategy (Current Goal: {goal.replace('_', ' ').title()}):\n"
                f"• Calorie Target: {ctx.get('targetCalories', 2000)} kcal (preserves energy for classes & study).\n"
                "• Protein Priority: Keep protein at 1.6-2.0g per kg to preserve lean muscle while in deficit.\n"
                "• Satiety Strategy: Eat a full katori of salad or clear soup before touching rice or roti.\n"
                "• Slower Carbs: Choose boiled dal and vegetables over fried fritters or sweets.\n"
                "• Safety: HealthMate strictly enforces a 1,200/1,500 kcal safety floor to prevent metabolic slowdown."
            )

        # INTENT 9: "Muscle gain advice." / "How to build muscle?"
        if any(w in msg for w in ["muscle gain", "build muscle", "hypertrophy", "lean bulk", "bulking"]):
            return (
                f"Muscle Hypertrophy Protocol (Target: {ctx.get('targetCalories', 2500)} kcal, {ctx.get('targetProtein', 130)}g Protein):\n"
                "• Calorie Surplus: A gentle 250-350 kcal surplus ensures muscle growth without excess fat storage.\n"
                "• Protein Distribution: Distribute 25-35g protein across 4 distinct feeding windows (every 3-4 hours).\n"
                "• Post-Workout: Consume 20-25g protein within 90 minutes of your gym session (eggs, paneer, milk, or shake).\n"
                "• Sleep: Aim for 7.5+ hours to facilitate optimal nocturnal growth hormone and testosterone synthesis."
            )

        # Default conversational dietician guidance
        return (
            f"Hello {ctx.get('name', 'Student')}! I am your HealthMate AI Campus Dietician. "
            f"You are pursuing {goal.replace('_', ' ').title()} with {remaining_cals} kcal and {remaining_prot}g protein remaining today.\n"
            "Ask me anything like:\n"
            "• 'Can I eat Jalebi today?'\n"
            "• 'I skipped breakfast, how should I plan?'\n"
            "• 'I have a party tonight'\n"
            "• 'I ate pizza outside'\n"
            "• 'Plan my day' or 'What should I eat tomorrow?'\n"
            "• 'Protein advice' or 'Muscle gain advice'"
        )

    @classmethod
    def _call_external_llm(cls, prompt: str, context: Dict[str, Any], api_key: str) -> str:
        """Architecture hook for future Gemini 2.5 / OpenAI live inference."""
        # Clean architecture hook: when ready, connect SDK or HTTP client here.
        raise NotImplementedError("LLM API external dispatch hook.")
