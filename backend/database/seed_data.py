import os
import csv
from datetime import datetime, timezone, timedelta
from pathlib import Path
from flask import Flask

from backend.models import (
    db,
    User,
    Profile,
    HealthCondition,
    Allergy,
    FoodPreference,
    FavoriteFood,
    FoodItem,
    NutritionData,
    MonthlyMenu,
    MenuDay,
    MenuMeal,
    MenuMealItem,
    MealHistory,
    DetectedMeal,
    Recommendation,
)


def seed_database(app: Flask) -> None:
    """Populate database with initial nutrition data, monthly mess menus, and demo student personas."""
    with app.app_context():
        # Ensure all tables exist
        db.create_all()
        
        base_dir = Path(__file__).resolve().parent
        nutrition_csv = base_dir / "nutrition_data.csv"
        menu_csv = base_dir / "menu_data.csv"
        
        # 1. Seed Nutrition Data & Food Items
        if FoodItem.query.first() is None:
            print("Seeding Food Items from CSV...")
            if nutrition_csv.exists():
                with open(nutrition_csv, mode="r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        name = row["food_name"].strip()
                        food = FoodItem(
                            name=name,
                            category=row.get("category", "Dish").strip(),
                            diet_type=row.get("diet_type", "VEGETARIAN").strip(),
                            serving_size=float(row.get("serving_size", 100)),
                            calories=float(row.get("calories", 0)),
                            protein=float(row.get("protein", 0)),
                            carbohydrates=float(row.get("carbs", 0)),
                            fat=float(row.get("fat", 0)),
                            fiber=float(row.get("fiber", 0)),
                            sodium=float(row.get("sodium", 0)) if row.get("sodium") else 0,
                            potassium=float(row.get("potassium", 0)) if row.get("potassium") else 0,
                            calcium=float(row.get("calcium", 0)) if row.get("calcium") else 0,
                            iron=float(row.get("iron", 0)) if row.get("iron") else 0,
                            sugar=float(row.get("sugar", 0)) if row.get("sugar") else 0,
                            description=row.get("description", "").strip(),
                        )
                        db.session.add(food)
                        
                        # Also seed into NutritionData table
                        nutri = NutritionData(
                            food_name=name,
                            serving_size=float(row.get("serving_size", 100)),
                            calories=float(row.get("calories", 0)),
                            protein=float(row.get("protein", 0)),
                            carbs=float(row.get("carbs", 0)),
                            fat=float(row.get("fat", 0)),
                            fiber=float(row.get("fiber", 0)),
                            category=row.get("category", "Dish").strip(),
                            diet_type=row.get("diet_type", "VEGETARIAN").strip(),
                        )
                        db.session.add(nutri)
                        
                db.session.commit()
                print("Food items seeded successfully.")
            else:
                print(f"Warning: {nutrition_csv} not found.")
        
        # 2. Seed Monthly Menu & Weekly Mess Schedule
        if MonthlyMenu.query.first() is None:
            print("Seeding Monthly Mess Menu from CSV...")
            monthly_menu = MonthlyMenu(
                month=10,
                year=2026,
                title="IIM Sambalpur October 2026 Recurring Mess Cycle",
                is_active=True,
            )
            db.session.add(monthly_menu)
            db.session.flush()
            
            # Cache of food item names to FoodItem objects
            all_foods = {f.name.lower(): f for f in FoodItem.query.all()}
            
            # Days cache: day_of_week -> MenuDay
            days_cache = {}
            for dow in ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]:
                mday = MenuDay(menu_id=monthly_menu.id, day_of_week=dow)
                db.session.add(mday)
                db.session.flush()
                days_cache[dow] = mday
                
            # Meals cache: (day_of_week, meal_type) -> MenuMeal
            meals_cache = {}
            
            if menu_csv.exists():
                with open(menu_csv, mode="r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        dow = row["day_of_week"].strip().upper()
                        meal_type = row["meal_type"].strip().upper()
                        food_name = row["food_name"].strip()
                        category = row.get("category", "Side").strip()
                        is_opt = row.get("is_optional", "false").lower() == "true"
                        
                        mday = days_cache.get(dow)
                        if not mday:
                            continue
                            
                        meal_key = (dow, meal_type)
                        if meal_key not in meals_cache:
                            menu_meal = MenuMeal(
                                menu_day_id=mday.id,
                                meal_type=meal_type,
                                start_time=row.get("start_time", "12:30"),
                                end_time=row.get("end_time", "14:30"),
                            )
                            db.session.add(menu_meal)
                            db.session.flush()
                            meals_cache[meal_key] = menu_meal
                        else:
                            menu_meal = meals_cache[meal_key]
                            
                        food_obj = all_foods.get(food_name.lower())
                        if food_obj:
                            item = MenuMealItem(
                                menu_meal_id=menu_meal.id,
                                food_item_id=food_obj.id,
                                category=category,
                                is_optional=is_opt,
                            )
                            db.session.add(item)
                            
                db.session.commit()
                print("Monthly menu seeded successfully.")
            else:
                print(f"Warning: {menu_csv} not found.")
                
        # 3. Seed Default IIM Sambalpur Student Personas
        demo_email = "bsdsai25alsriy@iimsambalpur.ac.in"
        user = User.query.filter_by(email=demo_email).first()
        if not user:
            print("Seeding Default Student Personas...")
            user = User(
                email=demo_email,
                name="Ankit Sharma",
                role="STUDENT",
                is_active=True,
            )
            user.set_password("IIMSambalpur@2026")
            db.session.add(user)
            db.session.flush()
            
            # Profile for Ankit: Goal Muscle Gain, Height 178cm, Weight 72kg
            profile = Profile(
                user_id=user.id,
                age=24,
                gender="MALE",
                height=178.0,
                weight=72.0,
                activity_level="VERY_ACTIVE",
                water_intake_target=3500.0,
                sleep_duration=7.5,
                goal_type="MUSCLE_GAIN",
                diet_preference="VEGETARIAN",
                bmi=22.7,
                bmi_category="NORMAL",
                bmr=1720.0,
                tdee=2960.0,
                target_calories=3200.0,
                target_protein=144.0,  # 2.0g per kg
                target_carbs=420.0,
                target_fat=88.0,
                target_fiber=42.0,
                health_score=92,
                nutrition_score=88,
            )
            db.session.add(profile)
            db.session.flush()
            
            # Add Food Preferences & Favorites
            fav1 = FavoriteFood(profile_id=profile.id, food_name="Paneer Lababdar", is_disliked=False)
            fav2 = FavoriteFood(profile_id=profile.id, food_name="Jeera Rice", is_disliked=False)
            dis1 = FavoriteFood(profile_id=profile.id, food_name="Karela", is_disliked=True)
            pref = FoodPreference(profile_id=profile.id, spice_level="MEDIUM", preferred_cuisine="NORTH_INDIAN")
            
            db.session.add_all([fav1, fav2, dis1, pref])
            
            # Add Initial Recommendations
            rec1 = Recommendation(
                user_id=user.id,
                title="Protein Target Optimization",
                message="To support your Muscle Gain goal, aim for 144g of protein daily. Tomorrow's dinner features Paneer Lababdar—take an extra portion to reach your target.",
                category="PROTEIN_DEFICIT",
                priority="HIGH",
                action_text="View High-Protein Items",
            )
            rec2 = Recommendation(
                user_id=user.id,
                title="Pre-Hydration Protocol",
                message="With your active training schedule in the Sambalpur climate, ensure you hydrate with at least 500ml water 30 minutes before your meals.",
                category="HYDRATION",
                priority="NORMAL",
            )
            db.session.add_all([rec1, rec2])
            
            # Add Sample Recent Meal
            rice = FoodItem.query.filter(FoodItem.name.ilike("%jeera rice%")).first()
            dal = FoodItem.query.filter(FoodItem.name.ilike("%navratan dal%")).first()
            paneer = FoodItem.query.filter(FoodItem.name.ilike("%paneer lababdar%")).first()
            roti = FoodItem.query.filter(FoodItem.name.ilike("%tawa roti%")).first()
            
            meal = MealHistory(
                user_id=user.id,
                meal_type="LUNCH",
                notes="Standard 5-Slot Mess Tray with Jeera Rice, Dal, Paneer and Tawa Roti",
                total_calories=750.0,
                total_protein=31.5,
                total_carbs=98.0,
                total_fat=24.5,
                total_fiber=11.2,
                ai_confidence=0.96,
                tray_type="IIM_SAMBALPUR_STANDARD_5_SLOT",
            )
            db.session.add(meal)
            db.session.flush()
            
            if rice:
                db.session.add(
                    DetectedMeal(
                        meal_history_id=meal.id,
                        food_item_id=rice.id,
                        generic_class="Rice",
                        food_name=rice.name,
                        estimated_weight=180.0,
                        calories=258.0,
                        protein=5.0,
                        carbs=50.4,
                        fat=4.2,
                        fiber=2.2,
                        depth_mm=22.5,
                        area_cm2=145.0,
                    )
                )
            if dal:
                db.session.add(
                    DetectedMeal(
                        meal_history_id=meal.id,
                        food_item_id=dal.id,
                        generic_class="Dal",
                        food_name=dal.name,
                        estimated_weight=130.0,
                        calories=143.0,
                        protein=7.1,
                        carbs=19.1,
                        fat=3.9,
                        fiber=5.9,
                        depth_mm=21.0,
                        area_cm2=85.0,
                    )
                )
            if paneer:
                db.session.add(
                    DetectedMeal(
                        meal_history_id=meal.id,
                        food_item_id=paneer.id,
                        generic_class="Paneer",
                        food_name=paneer.name,
                        estimated_weight=120.0,
                        calories=228.0,
                        protein=11.6,
                        carbs=9.6,
                        fat=16.0,
                        fiber=2.0,
                        depth_mm=20.0,
                        area_cm2=90.0,
                    )
                )
            if roti:
                db.session.add(
                    DetectedMeal(
                        meal_history_id=meal.id,
                        food_item_id=roti.id,
                        generic_class="Roti",
                        food_name=roti.name,
                        estimated_weight=70.0,
                        calories=170.0,
                        protein=5.6,
                        carbs=35.0,
                        fat=1.2,
                        fiber=4.8,
                        depth_mm=12.0,
                        area_cm2=120.0,
                    )
                )
                
            # Additional Persona 2: Priya Patel (PCOS, Weight Loss)
            priya_user = User(
                email="priya.p25@iimsambalpur.ac.in",
                name="Priya Patel",
                role="STUDENT",
                is_active=True,
            )
            priya_user.set_password("IIMSambalpur@2026")
            db.session.add(priya_user)
            db.session.flush()
            
            priya_profile = Profile(
                user_id=priya_user.id,
                age=23,
                gender="FEMALE",
                height=162.0,
                weight=64.0,
                activity_level="LIGHTLY_ACTIVE",
                water_intake_target=2800.0,
                sleep_duration=8.0,
                goal_type="FAT_LOSS",
                diet_preference="VEGETARIAN",
                bmi=24.4,
                bmi_category="NORMAL",
                bmr=1380.0,
                tdee=1900.0,
                target_calories=1500.0,
                target_protein=110.0,
                target_carbs=145.0,
                target_fat=42.0,
                target_fiber=35.0,
                health_score=84,
                nutrition_score=80,
            )
            db.session.add(priya_profile)
            db.session.flush()
            
            cond1 = HealthCondition(profile_id=priya_profile.id, name="PCOS", severity="MILD", notes="Sensitive to refined sugar spikes")
            db.session.add(cond1)
            
            db.session.commit()
            print("Default student personas and recent meal history seeded successfully.")


if __name__ == "__main__":
    from backend.app import create_app
    app = create_app()
    seed_database(app)
    print("Database seeding completed.")
