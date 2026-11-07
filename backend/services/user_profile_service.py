from typing import Dict, Any
from models import (
    db,
    User,
    Profile,
    HealthCondition,
    Allergy,
    FoodPreference,
    FavoriteFood,
)
from services.health_analysis_service import HealthAnalysisService


class UserProfileService:
    """User Profile Service (Module 7).
    Manages user biometrics, dietary preferences, health conditions, allergies, and lifestyle targets.
    """

    @classmethod
    def get_or_create_profile(cls, user_id: str) -> Profile:
        """Fetch existing profile for user or create an empty profile."""
        profile = Profile.query.filter_by(user_id=user_id).first()
        if not profile:
            profile = Profile(user_id=user_id, onboarding_complete=False)
            db.session.add(profile)
            db.session.commit()

        return profile

    @classmethod
    def update_profile(cls, user_id: str, data: Dict[str, Any]) -> Profile:
        """Update biometric attributes, conditions, allergies, and recompute health targets."""
        profile = cls.get_or_create_profile(user_id)
        complete_onboarding = data.get("completeOnboarding") is True

        # Update scalar fields
        if "age" in data:
            val_age = int(data["age"])
            if val_age < 18 or val_age > 120:
                raise ValueError("HealthMate V1 is designed for adult students (age 18 and above).")
            profile.age = val_age
        if "gender" in data:
            gender = str(data["gender"]).upper()
            if gender not in {"MALE", "FEMALE", "OTHER"}:
                raise ValueError("Gender must be MALE, FEMALE, or OTHER.")
            profile.gender = gender
        if "height" in data:
            height = float(data["height"])
            if not 80 <= height <= 250:
                raise ValueError("Height must be between 80 and 250 cm.")
            profile.height = height
        if "weight" in data:
            weight = float(data["weight"])
            if not 20 <= weight <= 500:
                raise ValueError("Weight must be between 20 and 500 kg.")
            profile.weight = weight
        if "activityLevel" in data:
            activity_level = str(data["activityLevel"]).upper()
            if activity_level not in {
                "SEDENTARY", "LIGHTLY_ACTIVE", "MODERATELY_ACTIVE",
                "VERY_ACTIVE", "EXTREMELY_ACTIVE",
            }:
                raise ValueError("Select a valid activity level.")
            profile.activity_level = activity_level
        if "goalType" in data:
            goal_type = str(data["goalType"]).upper()
            if goal_type not in {"WEIGHT_LOSS", "WEIGHT_GAIN", "FAT_LOSS", "MUSCLE_GAIN"}:
                raise ValueError("Select a valid health goal.")
            profile.goal_type = goal_type
        if "dietPreference" in data:
            profile.diet_preference = str(data["dietPreference"]).upper()
        if "religiousPreference" in data:
            profile.religious_preference = str(data["religiousPreference"]).upper()
        if "waterIntakeTarget" in data:
            profile.water_intake_target = float(data["waterIntakeTarget"])
        if "sleepDuration" in data:
            profile.sleep_duration = float(data["sleepDuration"])

        required_fields = (
            profile.age,
            profile.gender,
            profile.height,
            profile.weight,
            profile.activity_level,
            profile.goal_type,
        )
        if complete_onboarding and any(value is None for value in required_fields):
            raise ValueError("Complete all required onboarding fields before continuing.")
        if complete_onboarding:
            profile.onboarding_complete = True

        if profile.onboarding_complete:
            if (
                profile.age is None
                or profile.gender is None
                or profile.height is None
                or profile.weight is None
                or profile.activity_level is None
                or profile.goal_type is None
            ):
                raise ValueError("Complete all required onboarding fields before calculating health metrics.")
            metrics = HealthAnalysisService.compute_biometrics_and_targets(
                age=profile.age,
                gender=profile.gender,
                height=profile.height,
                weight=profile.weight,
                activity_level=profile.activity_level,
                goal_type=profile.goal_type,
            )
            profile.bmi = metrics["bmi"]
            profile.bmi_category = metrics["bmiCategory"]
            profile.bmr = metrics["bmr"]
            profile.tdee = metrics["tdee"]
            profile.target_calories = metrics["targetCalories"]
            profile.target_protein = metrics["targetProtein"]
            profile.target_carbs = metrics["targetCarbs"]
            profile.target_fat = metrics["targetFat"]
            profile.target_fiber = metrics["targetFiber"]
            profile.health_score = metrics["healthScore"]
            profile.nutrition_score = None

        # Update Health Conditions
        if "conditions" in data and isinstance(data["conditions"], list):
            HealthCondition.query.filter_by(profile_id=profile.id).delete()
            for cond in data["conditions"]:
                c_name = cond.get("name") if isinstance(cond, dict) else str(cond)
                c_sev = cond.get("severity", "MILD") if isinstance(cond, dict) else "MILD"
                if c_name:
                    db.session.add(
                        HealthCondition(
                            profile_id=profile.id,
                            name=c_name,
                            severity=c_sev,
                        )
                    )

        # Update Allergies
        if "allergies" in data and isinstance(data["allergies"], list):
            Allergy.query.filter_by(profile_id=profile.id).delete()
            for allergy in data["allergies"]:
                a_name = allergy.get("name") if isinstance(allergy, dict) else str(allergy)
                if a_name:
                    db.session.add(
                        Allergy(
                            profile_id=profile.id,
                            name=a_name,
                        )
                    )

        # Update Favorite Foods
        if "favoriteFoods" in data and isinstance(data["favoriteFoods"], list):
            FavoriteFood.query.filter_by(profile_id=profile.id, is_disliked=False).delete()
            for fav in data["favoriteFoods"]:
                f_name = fav.get("foodName") if isinstance(fav, dict) else str(fav)
                if f_name:
                    db.session.add(FavoriteFood(profile_id=profile.id, food_name=f_name, is_disliked=False))

        # Update Disliked Foods
        if "dislikedFoods" in data and isinstance(data["dislikedFoods"], list):
            FavoriteFood.query.filter_by(profile_id=profile.id, is_disliked=True).delete()
            for dis in data["dislikedFoods"]:
                d_name = dis.get("foodName") if isinstance(dis, dict) else str(dis)
                if d_name:
                    db.session.add(FavoriteFood(profile_id=profile.id, food_name=d_name, is_disliked=True))

        db.session.commit()
        return profile
