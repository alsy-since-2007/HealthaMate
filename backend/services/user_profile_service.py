from typing import Dict, Any, Optional
from backend.models import (
    db,
    User,
    Profile,
    HealthCondition,
    Allergy,
    FoodPreference,
    FavoriteFood,
)
from backend.services.health_analysis_service import HealthAnalysisService


class UserProfileService:
    """User Profile Service (Module 7).
    Manages user biometrics, dietary preferences, health conditions, allergies, and lifestyle targets.
    """

    @classmethod
    def get_or_create_profile(cls, user_id: str) -> Profile:
        """Fetch existing profile for user or create calibrated default profile."""
        profile = Profile.query.filter_by(user_id=user_id).first()
        if not profile:
            # Create default profile
            metrics = HealthAnalysisService.compute_biometrics_and_targets(
                age=24,
                gender="MALE",
                height=175.0,
                weight=70.0,
                activity_level="MODERATELY_ACTIVE",
                goal_type="MAINTENANCE",
            )
            profile = Profile(
                user_id=user_id,
                age=24,
                gender="MALE",
                height=175.0,
                weight=70.0,
                activity_level="MODERATELY_ACTIVE",
                water_intake_target=3000.0,
                sleep_duration=7.5,
                goal_type="MAINTENANCE",
                diet_preference="VEGETARIAN",
                bmi=metrics["bmi"],
                bmi_category=metrics["bmiCategory"],
                bmr=metrics["bmr"],
                tdee=metrics["tdee"],
                target_calories=metrics["targetCalories"],
                target_protein=metrics["targetProtein"],
                target_carbs=metrics["targetCarbs"],
                target_fat=metrics["targetFat"],
                target_fiber=metrics["targetFiber"],
                health_score=metrics["healthScore"],
                nutrition_score=metrics["nutritionScore"],
            )
            db.session.add(profile)
            db.session.commit()

        return profile

    @classmethod
    def update_profile(cls, user_id: str, data: Dict[str, Any]) -> Profile:
        """Update biometric attributes, conditions, allergies, and recompute health targets."""
        profile = cls.get_or_create_profile(user_id)

        # Update scalar fields
        if "age" in data:
            val_age = int(data["age"])
            if val_age < 18:
                raise ValueError("HealthMate V1 is designed for adult students (age 18 and above).")
            profile.age = val_age
        if "gender" in data:
            profile.gender = str(data["gender"]).upper()
        if "height" in data:
            profile.height = float(data["height"])
        if "weight" in data:
            profile.weight = float(data["weight"])
        if "activityLevel" in data:
            profile.activity_level = str(data["activityLevel"]).upper()
        if "goalType" in data:
            profile.goal_type = str(data["goalType"]).upper()
        if "dietPreference" in data:
            profile.diet_preference = str(data["dietPreference"]).upper()
        if "religiousPreference" in data:
            profile.religious_preference = str(data["religiousPreference"]).upper()
        if "waterIntakeTarget" in data:
            profile.water_intake_target = float(data["waterIntakeTarget"])
        if "sleepDuration" in data:
            profile.sleep_duration = float(data["sleepDuration"])

        # Safety rule: if BMI < 18.5, Weight Loss is disallowed and reverted to MAINTENANCE
        temp_bmi = profile.weight / ((profile.height / 100.0) ** 2) if profile.height else 22.0
        if temp_bmi < 18.5 and profile.goal_type in ("WEIGHT_LOSS", "FAT_LOSS"):
            profile.goal_type = "MAINTENANCE"

        # Recompute health engine metrics based on updated attributes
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
        profile.nutrition_score = metrics["nutritionScore"]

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
