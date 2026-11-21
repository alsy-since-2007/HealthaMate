import csv
from pathlib import Path
from flask import Flask

from models import (
    db,
    FoodItem,
    NutritionData,
)
from services.nutrition_service import NutritionService


def seed_database(app: Flask) -> None:
    """Populate the nutrition catalog without creating a sample mess menu."""
    with app.app_context():
        # Ensure all tables exist
        db.create_all()
        
        base_dir = Path(__file__).resolve().parent
        nutrition_csv = base_dir / "nutrition_data.csv"
        
        # 1. Seed Nutrition Data & Food Items
        if FoodItem.query.first() is None:
            print("Seeding Food Items from CSV...")
            if nutrition_csv.exists():
                with open(nutrition_csv, mode="r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        name = row["food_name"].strip()
                        serving_size = float(row.get("serving_size_g") or row.get("serving_size") or 100)
                        protein = float(row.get("protein_g") or row.get("protein") or 0)
                        carbs = float(row.get("carbs_g") or row.get("carbs") or 0)
                        fat = float(row.get("fat_g") or row.get("fat") or 0)
                        fiber = float(row.get("fiber_g") or row.get("fiber") or 0)
                        category = (row.get("food_class") or row.get("category") or "Dish").strip()
                        diet_type = (
                            "VEGETARIAN"
                            if str(row.get("vegetarian", "true")).lower() == "true"
                            else "NON_VEGETARIAN"
                        )
                        food = FoodItem(
                            name=name,
                            category=category,
                            diet_type=diet_type,
                            serving_size=serving_size,
                            calories=float(row.get("calories", 0)),
                            protein=protein,
                            carbohydrates=carbs,
                            fat=fat,
                            fiber=fiber,
                            nutrition_available=True,
                            sodium=float(row.get("sodium_mg") or row.get("sodium") or 0),
                            potassium=float(row.get("potassium_mg") or row.get("potassium") or 0),
                            calcium=float(row.get("calcium_mg") or row.get("calcium") or 0),
                            iron=float(row.get("iron_mg") or row.get("iron") or 0),
                            sugar=float(row.get("sugar_g") or row.get("sugar") or 0),
                            description=row.get("description", "").strip(),
                        )
                        db.session.add(food)
                        
                        # Also seed into NutritionData table
                        nutri = NutritionData(
                            food_name=name,
                            serving_size=serving_size,
                            calories=float(row.get("calories", 0)),
                            protein=protein,
                            carbs=carbs,
                            fat=fat,
                            fiber=fiber,
                            category=category,
                            diet_type=diet_type,
                        )
                        db.session.add(nutri)
                        
                db.session.commit()
                print("Food items seeded successfully.")
            else:
                print(f"Warning: {nutrition_csv} not found.")
        elif nutrition_csv.exists():
            nutrition_cache = NutritionService._load_csv_cache()
            for food in FoodItem.query.filter_by(nutrition_available=False).all():
                nutrition = nutrition_cache.get(food.name.strip().lower())
                if not nutrition:
                    continue
                food.category = nutrition["category"]
                food.diet_type = nutrition.get("diet_type", food.diet_type)
                food.serving_size = nutrition["serving_size"]
                food.calories = nutrition["calories"]
                food.protein = nutrition["protein"]
                food.carbohydrates = nutrition["carbs"]
                food.fat = nutrition["fat"]
                food.fiber = nutrition["fiber"]
                food.sodium = nutrition.get("sodium", 0)
                food.potassium = nutrition.get("potassium", 0)
                food.calcium = nutrition.get("calcium", 0)
                food.iron = nutrition.get("iron", 0)
                food.sugar = nutrition.get("sugar", 0)
                food.nutrition_available = True
            db.session.commit()
        
if __name__ == "__main__":
    from app import create_app
    app = create_app()
    seed_database(app)
    print("Database seeding completed.")
