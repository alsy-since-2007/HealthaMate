import csv
from pathlib import Path
from flask import Flask

from models import (
    db,
    FoodItem,
    NutritionData,
)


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
        
if __name__ == "__main__":
    from app import create_app
    app = create_app()
    seed_database(app)
    print("Database seeding completed.")
