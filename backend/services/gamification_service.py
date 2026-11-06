from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from backend.models import db, UserStreak, Achievement


STANDARD_BADGES = [
    {
        "badgeKey": "BALANCED_DIET_BADGE",
        "badgeTitle": "Balanced Diet Pro",
        "badgeDescription": "Achieved optimal macro balance (Calories, Protein, Fiber) across 5 logged meals.",
        "icon": "Salad",
    },
    {
        "badgeKey": "PROTEIN_CHAMPION",
        "badgeTitle": "Protein Champion",
        "badgeDescription": "Surpassed 100% of daily protein target 5 days in a row.",
        "icon": "Award",
    },
    {
        "badgeKey": "HYDRATION_HERO",
        "badgeTitle": "Hydration Master",
        "badgeDescription": "Hit campus hydration target of 3000ml for 7 consecutive days.",
        "icon": "Droplets",
    },
    {
        "badgeKey": "ZERO_WASTE_CHAMPION",
        "badgeTitle": "Zero Waste Hero",
        "badgeDescription": "Achieved a clean plate with under 5% residual food waste.",
        "icon": "Sparkles",
    },
]


class GamificationService:
    """Gamification Engine for HealthMate.
    Tracks user streaks, unlocks badges, and measures weekly nutritional goals.
    """

    @classmethod
    def get_or_create_streak(cls, user_id: str) -> UserStreak:
        """Fetch or initialize student streak record."""
        streak = UserStreak.query.filter_by(user_id=user_id).first()
        if not streak:
            streak = UserStreak(
                user_id=user_id,
                healthy_streak=3,
                protein_streak=4,
                hydration_streak=5,
                last_activity_date=datetime.now().strftime("%Y-%m-%d"),
            )
            db.session.add(streak)
            db.session.commit()
        return streak

    @classmethod
    def get_user_achievements(cls, user_id: str) -> List[Dict[str, Any]]:
        """Retrieve student's unlocked badges and available milestones."""
        existing = Achievement.query.filter_by(user_id=user_id).all()
        unlocked_keys = {a.badge_key for a in existing}

        achievements = []
        for badge in STANDARD_BADGES:
            is_unlocked = badge["badgeKey"] in unlocked_keys
            achievements.append({
                "badgeKey": badge["badgeKey"],
                "badgeTitle": badge["badgeTitle"],
                "badgeDescription": badge["badgeDescription"],
                "icon": badge["icon"],
                "isUnlocked": is_unlocked,
            })
        return achievements

    @classmethod
    def unlock_badge_if_eligible(
        cls,
        user_id: str,
        badge_key: str,
    ) -> Optional[Achievement]:
        """Grant an achievement badge to the student if not already awarded."""
        existing = Achievement.query.filter_by(user_id=user_id, badge_key=badge_key).first()
        if existing:
            return existing

        spec = next((b for b in STANDARD_BADGES if b["badgeKey"] == badge_key), None)
        if not spec:
            return None

        badge = Achievement(
            user_id=user_id,
            badge_key=badge_key,
            badge_title=spec["badgeTitle"],
            badge_description=spec["badgeDescription"],
            icon=spec["icon"],
        )
        db.session.add(badge)
        db.session.commit()
        return badge

    @classmethod
    def get_gamification_dashboard(cls, user_id: str) -> Dict[str, Any]:
        """Aggregate student streak numbers, badges, and weekly goal progress."""
        streak = cls.get_or_create_streak(user_id)
        badges = cls.get_user_achievements(user_id)

        return {
            "streaks": streak.to_dict(),
            "badges": badges,
            "weeklyGoals": [
                {
                    "title": "Protein Adherence",
                    "target": "5 / 7 days",
                    "current": 4,
                    "targetCount": 5,
                    "progressPercentage": 80,
                    "status": "ON_TRACK",
                },
                {
                    "title": "Hydration Discipline",
                    "target": "3000ml Daily",
                    "current": 2750,
                    "targetCount": 3000,
                    "progressPercentage": 91,
                    "status": "ON_TRACK",
                },
                {
                    "title": "Zero Waste Goal",
                    "target": "< 10% Waste",
                    "current": 8,
                    "targetCount": 10,
                    "progressPercentage": 80,
                    "status": "ACHIEVED",
                },
            ],
        }
