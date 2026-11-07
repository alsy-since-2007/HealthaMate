import os
import csv
from pathlib import Path
from flask import Flask

from models import (
    db,
    FoodItem,
    NutritionData,
    MonthlyMenu,
    MenuDay,
    MenuMeal,
    MenuMealItem,
)


def seed_database(app: Flask) -> None:
    """Populate the database with nutrition data and monthly mess menus."""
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
                


if __name__ == "__main__":
    from app import create_app
    app = create_app()
    seed_database(app)
    print("Database seeding completed.")
