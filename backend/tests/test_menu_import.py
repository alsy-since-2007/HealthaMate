import unittest
from unittest.mock import patch

import pandas as pd
from flask import Flask

from models import (
    db,
    FoodItem,
    MenuDay,
    MenuDetectionCorrection,
    MenuMeal,
    MenuMealItem,
    MonthlyMenu,
)
from routes.menu import _normalize_day, _parse_menu_rows_from_dataframe
from services.menu_matching_service import MenuMatchingService
from services.nutrition_service import NutritionService


class MenuImportParsingTests(unittest.TestCase):
    def test_parses_flat_rows_with_repeated_merged_cells(self):
        frame = pd.DataFrame([
            {"Day": "Monday", "Meal Type": "Lunch", "Food Category": "Rice", "Dish Name": "Jeera Rice"},
            {"Day": None, "Meal Type": None, "Food Category": "Dal", "Dish Name": "Arhar Dal Tadka"},
            {"Day": "Tuesday", "Meal Type": "Dinner", "Food Category": None, "Dish Name": "Paneer Lababdar"},
        ])

        rows = _parse_menu_rows_from_dataframe(frame)

        self.assertEqual(
            [(row["day"], row["mealType"], row["category"], row["dishName"]) for row in rows],
            [
                ("MONDAY", "LUNCH", "Rice", "Jeera Rice"),
                ("MONDAY", "LUNCH", "Dal", "Arhar Dal Tadka"),
                ("TUESDAY", "DINNER", "Paneer", "Paneer Lababdar"),
            ],
        )

    def test_parses_day_rows_with_meal_columns(self):
        frame = pd.DataFrame([
            {"Day": "Monday", "Breakfast": "Poha", "Lunch": "Plain Rice", "Dinner": "Chole"},
            {"Day": "Tuesday", "Breakfast": "Idli", "Lunch": "Rajma Masala", "Dinner": "Paneer Curry"},
        ])

        rows = _parse_menu_rows_from_dataframe(frame)

        self.assertEqual(len(rows), 6)
        self.assertEqual(
            [(row["day"], row["mealType"], row["dishName"]) for row in rows[:3]],
            [
                ("MONDAY", "BREAKFAST", "Poha"),
                ("MONDAY", "LUNCH", "Plain Rice"),
                ("MONDAY", "DINNER", "Chole"),
            ],
        )

    def test_parses_weekday_grid(self):
        frame = pd.DataFrame([
            ["Meal", "Monday", "Tuesday"],
            ["Breakfast", "Poha", "Idli"],
            ["Lunch", "Jeera Rice", "Rajma Masala"],
        ])

        rows = _parse_menu_rows_from_dataframe(frame)

        self.assertEqual(
            [(row["day"], row["mealType"], row["dishName"]) for row in rows],
            [
                ("MONDAY", "BREAKFAST", "Poha"),
                ("TUESDAY", "BREAKFAST", "Idli"),
                ("MONDAY", "LUNCH", "Jeera Rice"),
                ("TUESDAY", "LUNCH", "Rajma Masala"),
            ],
        )

    def test_normalizes_excel_date_values_to_weekdays(self):
        self.assertEqual(_normalize_day(pd.Timestamp("2026-10-19")), "MONDAY")
        self.assertEqual(_normalize_day("2026-10-19"), "MONDAY")

    def test_rejects_empty_workbook(self):
        with self.assertRaisesRegex(ValueError, "No menu data"):
            _parse_menu_rows_from_dataframe(pd.DataFrame())


class MenuMatchingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = Flask(__name__)
        cls.app.config.update(
            SQLALCHEMY_DATABASE_URI="sqlite://",
            SQLALCHEMY_TRACK_MODIFICATIONS=False,
        )
        db.init_app(cls.app)

    def setUp(self):
        self.app_context = self.app.app_context()
        self.app_context.push()
        db.drop_all()
        db.create_all()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.app_context.pop()

    def _create_menu(self):
        menu = MonthlyMenu(month=10, year=2026, title="Test menu", is_active=True)
        day = MenuDay(menu=menu, day_of_week="MONDAY")
        meal = MenuMeal(menu_day=day, meal_type="LUNCH")
        rice = FoodItem(
            name="Plain Rice",
            category="Rice",
            calories=130,
            protein=2.5,
            carbohydrates=28,
            fat=0.3,
            fiber=0.4,
        )
        menu_item = MenuMealItem(menu_meal=meal, food_item=rice, category="Rice")
        db.session.add(menu)
        db.session.add(menu_item)
        db.session.commit()
        return menu_item

    def test_matches_detector_class_to_today_menu_item(self):
        menu_item = self._create_menu()

        with patch.object(MenuMatchingService, "get_active_menu", return_value=menu_item.menu_meal.menu_day.menu):
            result = MenuMatchingService.map_generic_to_dish("Rice", "MONDAY", "LUNCH")

        self.assertEqual(result["mappedDish"], "Plain Rice")
        self.assertEqual(result["menuItemId"], menu_item.id)
        self.assertTrue(result["menuMatchFound"])
        self.assertTrue(result["menuContextAvailable"])
        self.assertEqual([item["id"] for item in result["candidateMenuItems"]], [menu_item.id])

    def test_unknown_food_stays_unmatched_with_today_menu_candidates(self):
        menu_item = self._create_menu()

        with (
            patch.object(MenuMatchingService, "get_active_menu", return_value=menu_item.menu_meal.menu_day.menu),
            patch.object(MenuMatchingService, "_find_global_fallback", side_effect=AssertionError("fallback should not run")),
        ):
            result = MenuMatchingService.map_generic_to_dish("Bread", "MONDAY", "LUNCH")

        self.assertEqual(result["mappedDish"], "Bread")
        self.assertIsNone(result["foodItem"])
        self.assertFalse(result["menuMatchFound"])
        self.assertTrue(result["menuContextAvailable"])
        self.assertEqual([item["name"] for item in result["candidateMenuItems"]], ["Plain Rice"])

    def test_multiple_candidates_are_ranked_by_confirmed_user_choices(self):
        first_item = self._create_menu()
        second_food = FoodItem(
            name="Jeera Rice",
            category="Rice",
            calories=150,
            protein=2.8,
            carbohydrates=27,
            fat=3.2,
            fiber=0.6,
        )
        second_item = MenuMealItem(
            menu_meal=first_item.menu_meal,
            food_item=second_food,
            category="Rice",
        )
        db.session.add(second_item)
        db.session.flush()
        db.session.add(MenuDetectionCorrection(
            detected_label="rice",
            menu_item_id=second_item.id,
            user_confirmed=True,
        ))
        db.session.commit()

        with patch.object(MenuMatchingService, "get_active_menu", return_value=first_item.menu_meal.menu_day.menu):
            result = MenuMatchingService.map_generic_to_dish("Rice", "MONDAY", "LUNCH")

        self.assertTrue(result["requiresMenuChoice"])
        self.assertFalse(result["menuMatchFound"])
        self.assertEqual(
            result["candidateMenuItems"][0]["id"],
            second_item.id,
        )
        self.assertEqual(result["candidateMenuItems"][0]["correctionCount"], 1)

    def test_unknown_food_has_unavailable_instead_of_fallback_nutrition(self):
        NutritionService._csv_cache = {}

        result = NutritionService.calculate_dish_nutrition("Unknown Dish", 100)

        self.assertFalse(result["nutritionAvailable"])
        self.assertIsNone(result["calories"])
        self.assertIsNone(result["protein"])

    def test_generic_estimate_uses_database_category_and_is_marked(self):
        NutritionService._csv_cache = {}
        db.session.add(FoodItem(
            name="Toor Dal",
            category="Dal",
            calories=120,
            protein=6,
            carbohydrates=20,
            fat=2,
            fiber=4,
            nutrition_available=True,
        ))
        db.session.commit()

        result = NutritionService.calculate_dish_nutrition("Unknown Dal", 50)

        self.assertTrue(result["nutritionAvailable"])
        self.assertTrue(result["isEstimated"])
        self.assertEqual(result["nutritionSource"], "estimated")
        self.assertEqual(result["calories"], 60)


if __name__ == "__main__":
    unittest.main()
