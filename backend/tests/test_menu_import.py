import unittest
from io import BytesIO
from unittest.mock import patch

import pandas as pd
from flask import Flask
from openpyxl import Workbook

from models import (
    db,
    FoodItem,
    MenuDay,
    MenuDetectionCorrection,
    MenuMeal,
    MenuMealItem,
    MonthlyMenu,
)
from routes.menu import (
    _normalize_day,
    _parse_menu_rows_from_dataframe,
    _read_excel_or_csv,
    _replace_monthly_menu,
)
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

    def test_parses_visual_weekly_matrix_with_aliases_and_multiline_dishes(self):
        frame = pd.DataFrame([
            ["Meal", "Monday", "Tuesday", "Wednesday"],
            ["Breakfast", "Uttapam\nTomato Chutney", "Poha", "Dosa"],
            ["Lunch", "Jeera Rice\nMix Vegetable; Arhar Dal Tadka\n• Chaach\n- Green Salad", "Plain Rice", "Veg Biryani"],
            ["Evening Snacks", "Samosa", "Tea", "Pav Bhaji"],
            ["Dinner", "Roti", "Paneer", "Chicken Curry"],
        ])

        rows = _parse_menu_rows_from_dataframe(frame)
        pairs = {(row["day"], row["mealType"], row["dishName"]) for row in rows}

        self.assertIn(("MONDAY", "BREAKFAST", "Uttapam"), pairs)
        self.assertIn(("MONDAY", "BREAKFAST", "Tomato Chutney"), pairs)
        self.assertIn(("MONDAY", "LUNCH", "Arhar Dal Tadka"), pairs)
        self.assertIn(("MONDAY", "LUNCH", "Green Salad"), pairs)
        self.assertIn(("TUESDAY", "SNACKS", "Tea"), pairs)
        self.assertIn(("WEDNESDAY", "DINNER", "Chicken Curry"), pairs)
        self.assertEqual(len(rows), 17)

    def test_xlsx_reader_propagates_merged_meal_cells_before_parsing(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(["Meal", "Monday", "Tuesday"])
        sheet.append(["BF", "Idli\nTomato Chutney", "Poha"])
        sheet.append([None, "Vada", "Upma"])
        sheet.append(["LN", "Jeera Rice\nMix Vegetable", "Plain Rice"])
        sheet.merge_cells("A2:A3")
        workbook_bytes = BytesIO()
        workbook.save(workbook_bytes)

        frames = _read_excel_or_csv(BytesIO(workbook_bytes.getvalue()), "mess-menu.xlsx")
        rows = _parse_menu_rows_from_dataframe(frames)
        pairs = {(row["day"], row["mealType"], row["dishName"]) for row in rows}

        self.assertIn(("MONDAY", "BREAKFAST", "Idli"), pairs)
        self.assertIn(("MONDAY", "BREAKFAST", "Tomato Chutney"), pairs)
        self.assertIn(("MONDAY", "BREAKFAST", "Vada"), pairs)
        self.assertIn(("TUESDAY", "BREAKFAST", "Upma"), pairs)
        self.assertIn(("MONDAY", "LUNCH", "Mix Vegetable"), pairs)

    def test_parses_iim_sambalpur_category_matrix_and_excludes_metadata(self):
        workbook = Workbook()
        sheet = workbook.active
        days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
        sheet.append(["MESS MENU OCTOBER"])
        sheet.append(["Sl. No.", "ITEMS", *days])
        sheet.append(["TIMING: BREAKFAST (8:00 AM TO 10:30 AM) DAILY (BREAD + BUTTER + JAM)"])
        sheet.merge_cells("A3:I3")
        sheet.append([1, "MAIN", "UTTAPAM", "PANEER PARATHA", "IDLI + VADA", "BESAN CHILA", "INDORI POHA", "ALOO PARATHA", "MASALA DOSA"])
        sheet.append([2, "EXTRA", "TOMATO CHUTNEY", "CURD + GREEN CHUTNEY", "SAMBHAR + COCONUT CHUTNEY", "RED CHUTNEY", "SEV + ONION", "CURD + CHUTNY", "SAMBHAR"])
        sheet.append(["LUNCH (1:00 PM TO 3:30 PM) PICKLE + PAPAD + ROTI"])
        sheet.merge_cells("A6:I6")
        sheet.append([1, "RICE", "JEERA RICE", "PLAIN RICE", "PLAIN RICE", "ONION RICE", "PLAIN RICE", "PLAIN RICE", "ONION RICE"])
        sheet.append([2, "VEG 1", "MIX VEGETABLE", "RAJMA MASALA", "KADI PAKORE", "CHOLE", "RAJMA MASALA", "ALOO CHOKHA FRY", "SOYABEAN ALOO CURRY"])
        sheet.append(["SNACKS (5:30 PM TO 6:30 PM)"])
        sheet.merge_cells("A9:I9")
        sheet.append([1, "WEEK 1&3", "PAPDI CHAT + IMLY CHUTNY + DAHI", "PAV BHAJI", "MAYO VEG SANDWICH", "ALOO SANDWICH", "SAMOSA CHAT", "RED PASTA", "ALOO BONDA"])
        sheet.append([2, "WEEK 2&4", "HAKKA NOODLES", "CHOLE KULCHE", "ALOO TIKKI", "MISAL PAV", "SWEET POTATO CHAT", "WHITE SAUCE PASTA", "PANI PURI"])
        sheet.append([3, "TEA/COFFEE", "TEA", "COFFEE", "TEA", "COFFEE", "TEA", "COFFEE", "TEA"])
        sheet.append(["DINNER (8:00 PM TO 10:30 PM)"])
        sheet.merge_cells("A13:I13")
        sheet.append([1, "RICE", "JEERA RICE", "PLAIN RICE", "VEG BIRYANI", "PLAIN RICE", "ONION RICE", "VEG FRIED RICE", "PLAIN RICE"])
        workbook_bytes = BytesIO()
        workbook.save(workbook_bytes)

        frames = _read_excel_or_csv(BytesIO(workbook_bytes.getvalue()), "mess-menu.xlsx")
        diagnostics = {}
        rows = _parse_menu_rows_from_dataframe(frames, diagnostics)
        pairs = {(row["day"], row["mealType"], row["dishName"]) for row in rows}

        self.assertIn(("MONDAY", "BREAKFAST", "UTTAPAM"), pairs)
        self.assertIn(("MONDAY", "BREAKFAST", "TOMATO CHUTNEY"), pairs)
        self.assertIn(("TUESDAY", "BREAKFAST", "CURD"), pairs)
        self.assertIn(("TUESDAY", "BREAKFAST", "GREEN CHUTNEY"), pairs)
        self.assertIn(("MONDAY", "LUNCH", "JEERA RICE"), pairs)
        self.assertIn(("MONDAY", "SNACKS", "PAPDI CHAT"), pairs)
        self.assertIn(("MONDAY", "SNACKS", "IMLY CHUTNY"), pairs)
        self.assertIn(("MONDAY", "SNACKS", "DAHI"), pairs)
        self.assertIn(("MONDAY", "SNACKS", "TEA"), pairs)
        self.assertIn(("MONDAY", "DINNER", "JEERA RICE"), pairs)
        self.assertIn(("WEDNESDAY", "BREAKFAST", "IDLI"), pairs)
        self.assertIn(("WEDNESDAY", "BREAKFAST", "VADA"), pairs)
        self.assertFalse(any(row["dishName"] in {"MAIN", "EXTRA", "RICE", "VEG 1", "WEEK 1&3", "TIMING"} for row in rows))
        papdi = next(row for row in rows if row["dishName"] == "PAPDI CHAT")
        self.assertEqual(papdi["sourceDish"], "PAPDI CHAT + IMLY CHUTNY + DAHI")
        self.assertEqual(papdi["category"], "WEEK 1&3")
        self.assertEqual(diagnostics["mealItemCounts"]["BREAKFAST"], 19)
        self.assertEqual(diagnostics["mealItemCounts"]["LUNCH"], 14)
        self.assertEqual(diagnostics["mealItemCounts"]["SNACKS"], 23)
        self.assertEqual(diagnostics["mealItemCounts"]["DINNER"], 7)
        self.assertEqual(set(diagnostics["detectedDays"]), set(days))
        self.assertIn("MAIN", diagnostics["skippedCategories"])
        self.assertTrue(any("BREAKFAST" in header for header in diagnostics["skippedHeaders"]))
        self.assertGreater(diagnostics["skippedRows"], 0)

    def test_splits_plus_combinations_and_preserves_source_dish(self):
        frame = pd.DataFrame([
            {"Day": "Monday", "Meal Type": "Breakfast", "Category": "MAIN", "Dish Name": "INDORI POHA + OMELETTE"},
            {"Day": "Tuesday", "Meal Type": "Breakfast", "Category": "MAIN", "Dish Name": "IDLI + VADA + OMELETTE"},
            {"Day": "Wednesday", "Meal Type": "Breakfast", "Category": "EXTRA", "Dish Name": "SAMBHAR + COCONUT CHUTNEY"},
            {"Day": "Thursday", "Meal Type": "Breakfast", "Category": "EXTRA", "Dish Name": "CURD + GREEN CHUTNEY"},
            {"Day": "Friday", "Meal Type": "Snacks", "Category": "EXTRAS", "Dish Name": "GARLIC CHUTNEY + APPALAM"},
            {"Day": "Saturday", "Meal Type": "Dinner", "Category": "SWEETS", "Dish Name": "JELEBI RABDI"},
            {"Day": "Sunday", "Meal Type": "Dinner", "Category": "VEG 1", "Dish Name": "RAJMA MASALA"},
            {"Day": "Monday", "Meal Type": "Dinner", "Category": "VEG 2", "Dish Name": "PANEER LABABDAR"},
        ])

        rows = _parse_menu_rows_from_dataframe(frame)
        rows_by_day = {}
        for row in rows:
            rows_by_day.setdefault(row["day"], []).append(row)

        self.assertEqual(
            [row["dishName"] for row in rows_by_day["MONDAY"]],
            ["INDORI POHA", "OMELETTE", "PANEER LABABDAR"],
        )
        self.assertEqual(
            [row["dishName"] for row in rows_by_day["TUESDAY"]],
            ["IDLI", "VADA", "OMELETTE"],
        )
        self.assertEqual(
            [row["dishName"] for row in rows_by_day["WEDNESDAY"]],
            ["SAMBHAR", "COCONUT CHUTNEY"],
        )
        self.assertEqual(
            [row["dishName"] for row in rows_by_day["THURSDAY"]],
            ["CURD", "GREEN CHUTNEY"],
        )
        self.assertEqual(
            [row["dishName"] for row in rows_by_day["FRIDAY"]],
            ["GARLIC CHUTNEY", "APPALAM"],
        )
        self.assertEqual(rows_by_day["SATURDAY"][0]["dishName"], "JELEBI RABDI")
        self.assertIsNone(rows_by_day["SATURDAY"][0].get("sourceDish"))
        self.assertEqual(rows_by_day["MONDAY"][0]["category"], "MAIN")
        self.assertEqual(rows_by_day["MONDAY"][0]["mealType"], "BREAKFAST")
        self.assertEqual(
            rows_by_day["MONDAY"][0]["sourceDish"],
            "INDORI POHA + OMELETTE",
        )

    def test_reports_breakfast_warning_when_no_breakfast_items_are_found(self):
        diagnostics = {}
        rows = _parse_menu_rows_from_dataframe(pd.DataFrame([
            ["Sl. No.", "ITEMS", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            ["LUNCH (1:00 PM)", None, None, None, None, None, None, None, None],
            [1, "RICE", "Plain Rice", "Plain Rice", "Plain Rice", "Plain Rice", "Plain Rice", "Plain Rice", "Plain Rice"],
        ]), diagnostics)

        self.assertEqual(len(rows), 7)
        self.assertEqual(diagnostics["mealItemCounts"]["BREAKFAST"], 0)
        self.assertTrue(any("No breakfast items" in warning for warning in diagnostics["warnings"]))

    def test_accepts_camel_case_header_rows(self):
        frame = pd.DataFrame([
            ["Day", "MealType", "Category", "DishName"],
            ["Monday", "Morning", "Bread", "Aloo Paratha"],
            ["Tuesday", "LN", "Rice", "Plain Rice"],
        ])

        rows = _parse_menu_rows_from_dataframe(frame)

        self.assertEqual(
            [(row["day"], row["mealType"], row["dishName"]) for row in rows],
            [("MONDAY", "BREAKFAST", "Aloo Paratha"), ("TUESDAY", "LUNCH", "Plain Rice")],
        )

    def test_normalizes_excel_date_values_to_weekdays(self):
        self.assertEqual(_normalize_day(pd.Timestamp("2026-10-19")), "MONDAY")
        self.assertEqual(_normalize_day("2026-10-19"), "MONDAY")

    def test_empty_workbook_returns_preview_warning(self):
        diagnostics = {}

        rows = _parse_menu_rows_from_dataframe(pd.DataFrame(), diagnostics)

        self.assertEqual(rows, [])
        self.assertIn("No menu data found", diagnostics["parseErrors"][0])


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

    def test_detector_can_match_only_one_split_menu_item(self):
        rice_item = self._create_menu()
        omelette = FoodItem(
            name="Omelette",
            category="Non-Veg",
            calories=155,
            protein=11,
            carbohydrates=1,
            fat=11,
            fiber=0,
        )
        omelette_menu_item = MenuMealItem(
            menu_meal=rice_item.menu_meal,
            food_item=omelette,
            category="MAIN",
            source_dish="INDORI POHA + OMELETTE",
        )
        db.session.add(omelette_menu_item)
        db.session.commit()

        with patch.object(MenuMatchingService, "get_active_menu", return_value=rice_item.menu_meal.menu_day.menu):
            result = MenuMatchingService.map_generic_to_dish("Egg", "MONDAY", "LUNCH")

        self.assertEqual(result["mappedDish"], "Omelette")
        self.assertEqual(result["menuItemId"], omelette_menu_item.id)
        self.assertEqual([item["id"] for item in result["candidateMenuItems"]], [omelette_menu_item.id])

    def test_menu_import_persists_each_split_item_and_original_source(self):
        menu = _replace_monthly_menu(10, 2026, [
            {
                "day": "MONDAY",
                "mealType": "BREAKFAST",
                "category": "MAIN",
                "dishName": "INDORI POHA",
                "sourceDish": "INDORI POHA + OMELETTE",
            },
            {
                "day": "MONDAY",
                "mealType": "BREAKFAST",
                "category": "MAIN",
                "dishName": "OMELETTE",
                "sourceDish": "INDORI POHA + OMELETTE",
            },
        ])

        imported_items = MenuMealItem.query.join(MenuMeal).join(MenuDay).filter(
            MenuDay.menu_id == menu.id,
            MenuMeal.meal_type == "BREAKFAST",
        ).all()

        self.assertEqual(
            {item.food_item.name for item in imported_items},
            {"INDORI POHA", "OMELETTE"},
        )
        self.assertEqual(
            {item.source_dish for item in imported_items},
            {"INDORI POHA + OMELETTE"},
        )

    def test_nutrition_aggregates_individual_split_menu_items(self):
        NutritionService._csv_cache = {}
        db.session.add_all([
            FoodItem(
                name="INDORI POHA",
                category="Breakfast",
                calories=160,
                protein=4,
                carbohydrates=28,
                fat=4,
                fiber=3,
                nutrition_available=True,
            ),
            FoodItem(
                name="OMELETTE",
                category="Breakfast",
                calories=155,
                protein=11,
                carbohydrates=1,
                fat=11,
                fiber=0,
                nutrition_available=True,
            ),
        ])
        db.session.commit()

        result = NutritionService.calculate_tray_nutrition([
            {"dishName": "INDORI POHA", "weight": 100},
            {"dishName": "OMELETTE", "weight": 100},
        ])

        self.assertEqual([item["foodName"] for item in result["items"]], ["INDORI POHA", "OMELETTE"])
        self.assertEqual(result["calories"], 315)
        self.assertEqual(result["protein"], 15)
        self.assertEqual(result["carbs"], 29)
        self.assertEqual(result["fat"], 15)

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
