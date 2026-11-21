import csv
import io
import re
from datetime import datetime

import pandas as pd
from flask import Blueprint, request, jsonify

from models import db, MonthlyMenu, MenuDay, MenuMeal, MenuMealItem, FoodItem
from services.nutrition_service import NutritionService
from services.menu_matching_service import MenuMatchingService
from utils.response_helpers import api_response, error_response
from utils.auth_middleware import jwt_required

menu_bp = Blueprint("menu", __name__, url_prefix="/menu")

DAY_ORDER = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
MEAL_ALIASES = {
    "BREAKFAST": ["breakfast", "bf"],
    "LUNCH": ["lunch", "lun"],
    "SNACKS": ["snacks", "snack", "tea", "evening snack"],
    "DINNER": ["dinner", "dinn"],
}


def _normalize_day(value):
    if isinstance(value, (datetime, pd.Timestamp)):
        return value.strftime("%A").upper()
    raw = str(value or "").strip().lower().replace("-", " ").replace("_", " ")
    if re.search(r"\b\d{4}\s+\d{1,2}\s+\d{1,2}\b", raw):
        parsed_date = pd.to_datetime(value, errors="coerce")
        if not pd.isna(parsed_date):
            return parsed_date.strftime("%A").upper()
    for day in DAY_ORDER:
        if re.search(rf"\b{day.lower()[:3]}(?:day)?\b", raw):
            return day
    mapping = {
        "monday": "MONDAY",
        "tuesday": "TUESDAY",
        "wednesday": "WEDNESDAY",
        "thursday": "THURSDAY",
        "friday": "FRIDAY",
        "saturday": "SATURDAY",
        "sunday": "SUNDAY",
    }
    return mapping.get(raw, raw.upper())


def _normalize_meal(value):
    raw = str(value or "").strip().lower().replace("-", " ").replace("_", " ")
    for meal, aliases in MEAL_ALIASES.items():
        if raw == meal.lower() or raw in {alias.lower() for alias in aliases}:
            return meal
    if raw.startswith("break"):
        return "BREAKFAST"
    if raw.startswith("lunch"):
        return "LUNCH"
    if raw.startswith("snack") or raw.startswith("tea"):
        return "SNACKS"
    if raw.startswith("dinner"):
        return "DINNER"
    raise ValueError(f"Unsupported meal type: {value}")


def _normalize_header(value):
    return str(value or "").strip().lower().replace("-", " ").replace("_", " ")


def _is_blank(value):
    return value is None or pd.isna(value) or not str(value).strip()


def _split_items(value):
    if _is_blank(value):
        return []
    return [item.strip(" \t•-*") for item in re.split(r"[\r\n;]+", str(value)) if item.strip(" \t•-*")]


def _infer_category(dish_name):
    name = dish_name.lower()
    if any(term in name for term in ("rice", "biryani", "pulao", "khichdi")):
        return "Rice"
    if any(term in name for term in ("dal", "sambar", "sambhar")):
        return "Dal"
    if any(term in name for term in ("roti", "chapati", "phulka", "paratha", "naan", "bread", "puri", "poori")):
        return "Bread"
    if any(term in name for term in ("curd", "chaach", "buttermilk", "raita", "yogurt")):
        return "Dairy"
    if any(term in name for term in ("chicken", "mutton", "fish", "egg", "meat")):
        return "Non-Veg"
    if any(term in name for term in ("halwa", "kheer", "sweet", "jamun", "dessert")):
        return "Dessert"
    if "paneer" in name:
        return "Paneer"
    if "salad" in name:
        return "Salad"
    return "Sabji"


def _read_excel_or_csv(file_like, filename):
    if not file_like:
        return None
    if hasattr(file_like, "read"):
        data = file_like.read()
    else:
        data = file_like

    if isinstance(data, str):
        raw = data.strip()
        if not raw:
            return None
        if "," in raw or "\n" in raw:
            return pd.read_csv(io.StringIO(raw))
        return pd.read_excel(io.BytesIO(raw.encode("utf-8")))

    if filename and filename.lower().endswith(".csv"):
        return pd.read_csv(io.BytesIO(data))
    if filename and filename.lower().endswith(".xlsx"):
        return pd.read_excel(io.BytesIO(data), engine="openpyxl", sheet_name=None)
    if filename and filename.lower().endswith(".xls"):
        return pd.read_excel(io.BytesIO(data), engine="xlrd", sheet_name=None)
    if hasattr(data, "seek"):
        data.seek(0)
    return pd.read_excel(io.BytesIO(data), engine="openpyxl")


def _parse_menu_rows_from_dataframe(df):
    if isinstance(df, dict):
        frames = list(df.values())
    elif isinstance(df, list):
        frames = df
    elif isinstance(df, pd.DataFrame):
        frames = [df]
    else:
        frames = []
    frames = [frame for frame in frames if isinstance(frame, pd.DataFrame) and not frame.empty]
    if not frames:
        raise ValueError("No menu data found in the uploaded file.")

    rows = []
    seen = set()
    valid_days = set(DAY_ORDER)

    def add_items(day_value, meal_value, category_value, food_value, row_number):
        if _is_blank(day_value) or _is_blank(meal_value) or _is_blank(food_value):
            return
        day = _normalize_day(day_value)
        if day not in valid_days:
            raise ValueError(f"Unsupported day value '{day_value}' on row {row_number}.")
        try:
            meal = _normalize_meal(meal_value)
        except ValueError as exc:
            raise ValueError(f"Unsupported meal type '{meal_value}' on row {row_number}.") from exc
        category = "" if _is_blank(category_value) else str(category_value).strip()
        for dish_name in _split_items(food_value):
            food_category = category or _infer_category(dish_name)
            dedupe_key = (day, meal, food_category.casefold(), dish_name.casefold())
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)
            rows.append({
                "day": day,
                "mealType": meal,
                "category": food_category,
                "dishName": dish_name,
            })

    meal_column_aliases = {
        "BREAKFAST": {"breakfast", "bf"},
        "LUNCH": {"lunch"},
        "SNACKS": {"snacks", "snack", "tea", "evening snack", "evening snacks"},
        "DINNER": {"dinner"},
    }

    for frame in frames:
        columns = {_normalize_header(col): col for col in frame.columns}
        day_col = next((columns[key] for key in ("day", "day of week", "weekday", "date") if key in columns), None)
        meal_col = next((columns[key] for key in ("meal", "meal type", "mealtime") if key in columns), None)
        category_col = next((columns[key] for key in ("category", "food category", "food type") if key in columns), None)
        dish_col = next((columns[key] for key in ("dish name", "food name", "item name", "food item", "item", "menu item") if key in columns), None)

        if day_col is not None and meal_col is not None:
            if dish_col is not None:
                previous_day = previous_meal = None
                for index, row in frame.iterrows():
                    if not _is_blank(row[day_col]):
                        previous_day = row[day_col]
                    if not _is_blank(row[meal_col]):
                        previous_meal = row[meal_col]
                    category_value = row[category_col] if category_col is not None else None
                    add_items(previous_day, previous_meal, category_value, row[dish_col], index + 2)
            else:
                meal_columns = {
                    col: next((meal for meal, aliases in meal_column_aliases.items() if _normalize_header(col) in aliases), None)
                    for col in frame.columns
                }
                previous_day = None
                for index, row in frame.iterrows():
                    if not _is_blank(row[day_col]):
                        previous_day = row[day_col]
                    for col, meal in meal_columns.items():
                        if meal and not _is_blank(row[col]):
                            add_items(previous_day, meal, None, row[col], index + 2)
            continue

        if day_col is not None:
            meal_columns = {
                col: next((meal for meal, aliases in meal_column_aliases.items() if _normalize_header(col) in aliases), None)
                for col in frame.columns
            }
            if any(meal_columns.values()):
                previous_day = None
                for index, row in frame.iterrows():
                    if not _is_blank(row[day_col]):
                        previous_day = row[day_col]
                    category_value = row[category_col] if category_col is not None else None
                    for col, meal in meal_columns.items():
                        if meal and not _is_blank(row[col]):
                            add_items(previous_day, meal, category_value, row[col], index + 2)
                continue

        matrix = frame.astype(object).where(pd.notna(frame), None).values.tolist()
        day_columns = {}
        meal_rows = {}
        for row_index, values in enumerate(matrix[:12]):
            for col_index, value in enumerate(values):
                if _is_blank(value):
                    continue
                try:
                    normalized_day = _normalize_day(value)
                    if normalized_day in valid_days:
                        day_columns[col_index] = normalized_day
                except (TypeError, ValueError):
                    pass
                try:
                    meal_rows[row_index] = _normalize_meal(value)
                except (TypeError, ValueError):
                    pass
        if day_columns and meal_rows:
            for row_index, meal in meal_rows.items():
                for col_index, day in day_columns.items():
                    if col_index < len(matrix[row_index]):
                        add_items(day, meal, None, matrix[row_index][col_index], row_index + 1)
            continue

    if not rows:
        raise ValueError(
            "No menu items could be extracted. Use columns for Day, Meal Type, Category, and Dish Name, "
            "or a weekly grid with weekdays and meal rows."
        )

    return rows


def _upsert_food_item(name, category):
    food = FoodItem.query.filter_by(name=name).first()
    nutrition = NutritionService.get_food_item_nutrition(name)
    if food:
        if nutrition and not getattr(food, "nutrition_available", True):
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
            food.description = None
        return food

    food = FoodItem(
        name=name,
        category=nutrition.get("category") if nutrition else category,
        diet_type=nutrition.get("diet_type", "VEGETARIAN") if nutrition else "VEGETARIAN",
        serving_size=nutrition.get("serving_size", 100) if nutrition else 100,
        serving_unit="g",
        calories=nutrition.get("calories", 0) if nutrition else 0,
        protein=nutrition.get("protein", 0) if nutrition else 0,
        carbohydrates=nutrition.get("carbs", 0) if nutrition else 0,
        fat=nutrition.get("fat", 0) if nutrition else 0,
        fiber=nutrition.get("fiber", 0) if nutrition else 0,
        sodium=nutrition.get("sodium", 0) if nutrition else 0,
        potassium=nutrition.get("potassium", 0) if nutrition else 0,
        calcium=nutrition.get("calcium", 0) if nutrition else 0,
        iron=nutrition.get("iron", 0) if nutrition else 0,
        sugar=nutrition.get("sugar", 0) if nutrition else 0,
        nutrition_available=nutrition is not None,
        description=None if nutrition else "Nutrition profile unavailable; update this item in Menu Management.",
    )
    db.session.add(food)
    db.session.flush()
    return food


def _replace_monthly_menu(month, year, rows):
    existing = MonthlyMenu.query.filter_by(month=month, year=year).all()
    for menu in existing:
        db.session.delete(menu)

    MonthlyMenu.query.filter_by(is_active=True).update({"is_active": False})
    monthly_menu = MonthlyMenu(month=month, year=year, title=f"IIM Sambalpur Mess Menu - {month}/{year}", is_active=True)
    db.session.add(monthly_menu)
    db.session.flush()

    day_map = {}
    for dow in DAY_ORDER:
        day = MenuDay(menu_id=monthly_menu.id, day_of_week=dow)
        db.session.add(day)
        db.session.flush()
        day_map[dow] = day

    grouped = {}
    for row in rows:
        grouped.setdefault((row["day"], row["mealType"]), []).append(row)

    for (dow, meal_type), items in grouped.items():
        menu_meal = MenuMeal(menu_day_id=day_map[dow].id, meal_type=meal_type)
        db.session.add(menu_meal)
        db.session.flush()
        for item in items:
            food = _upsert_food_item(item["dishName"], item["category"])
            menu_item = MenuMealItem(
                menu_meal_id=menu_meal.id,
                food_item_id=food.id,
                category=item["category"],
                is_optional=False,
            )
            db.session.add(menu_item)

    db.session.commit()
    return monthly_menu


def _is_menu_admin():
    if not getattr(request, "user", None) or request.user.role not in ("ADMIN", "MESS_MANAGER"):
        return False
    return True


def _read_uploaded_menu():
    payload = request.get_json(silent=True) or request.form.to_dict() or {}
    uploaded_file = next(
        (request.files.get(key) for key in ("file", "excelFile", "menuFile", "upload") if key in request.files),
        None,
    )
    if uploaded_file is not None and getattr(uploaded_file, "filename", None):
        return _read_excel_or_csv(uploaded_file, uploaded_file.filename), payload
    if payload.get("rows"):
        return pd.DataFrame(payload["rows"]), payload
    if payload.get("csvContent"):
        return pd.read_csv(io.StringIO(str(payload["csvContent"]))), payload
    if payload.get("excelContent"):
        import base64
        excel_bytes = base64.b64decode(str(payload["excelContent"]))
        return _read_excel_or_csv(excel_bytes, payload.get("filename", "menu.xlsx")), payload
    raise ValueError("Upload file, CSV content, or rows array is required.")


def _menu_import_counts(rows):
    return {
        meal_type: len({row["day"] for row in rows if row["mealType"] == meal_type})
        for meal_type in ("BREAKFAST", "LUNCH", "SNACKS", "DINNER")
    }


@menu_bp.route("/preview", methods=["POST"])
@jwt_required
def preview_menu_upload():
    if not _is_menu_admin():
        return error_response("Administrator access is required to manage menus.", 403)
    try:
        dataframe, _ = _read_uploaded_menu()
        rows = _parse_menu_rows_from_dataframe(dataframe)
    except ValueError as exc:
        return error_response(str(exc), 400)
    except Exception as exc:
        return error_response(f"Menu preview failed: {str(exc)}", 400)
    return api_response(
        {
            "rows": rows,
            "itemsStored": len(rows),
            "mealDaysImported": _menu_import_counts(rows),
        },
        message="Menu file parsed successfully.",
        status_code=200,
    )


@menu_bp.route("/upload", methods=["POST"])
@menu_bp.route("/upload/excel", methods=["POST"])
@jwt_required
def upload_menu_excel():
    if not _is_menu_admin():
        return error_response("Administrator access is required to manage menus.", 403)

    try:
        dataframe, payload = _read_uploaded_menu()
        month = int(payload.get("month") or datetime.now().month)
        year = int(payload.get("year") or datetime.now().year)
    except (ValueError, TypeError) as exc:
        return error_response(f"Invalid menu upload: {str(exc)}", 400)

    try:
        rows = _parse_menu_rows_from_dataframe(dataframe)
        menu = _replace_monthly_menu(month, year, rows)
    except ValueError as exc:
        return error_response(str(exc), 400)
    except Exception as exc:
        return error_response(f"Menu upload failed: {str(exc)}", 500)

    return api_response(
        {
            "menu": menu.to_dict(),
            "month": month,
            "year": year,
            "itemsStored": len(rows),
            "mealDaysImported": _menu_import_counts(rows),
        },
        message="Menu file uploaded and stored successfully.",
        status_code=200,
    )


@menu_bp.route("/lookup", methods=["GET", "POST"])
def lookup_menu_item():
    request_data = request.get_json(silent=True) or {}
    if not request_data:
        request_data = request.args.to_dict(flat=True)

    generic_label = request_data.get("genericClass") or request_data.get("label") or request_data.get("generic")
    day_of_week = request_data.get("dayOfWeek") or request_data.get("day") or MenuMatchingService.get_current_day_of_week()
    meal_type = request_data.get("mealType") or request_data.get("meal") or "LUNCH"

    if not generic_label:
        return error_response("genericClass or label is required.", 400)

    reverse = MenuMatchingService.resolve_final_prediction(
        generic_label,
        day_of_week=day_of_week,
        meal_type=meal_type,
    )
    return jsonify({"success": True, **reverse}), 200


@menu_bp.route("/today", methods=["GET"])
def get_today_menu():
    """Retrieve today's complete mess menu for IIM Sambalpur.
    Covers: Breakfast, Lunch, Snacks, Dinner with scheduled dishes and serving timings.
    """
    dow = MenuMatchingService.get_current_day_of_week()
    active_menu = MonthlyMenu.query.filter_by(is_active=True).first()

    if not active_menu:
        return error_response("Active mess menu schedule not found in database.", 404)

    menu_day = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=dow).first()
    if not menu_day:
        return error_response(f"Menu schedule for {dow} not found.", 404)

    return jsonify({
        "success": True,
        "dayOfWeek": dow,
        "date": datetime.now().strftime("%Y-%m-%d"),
        "menuCycle": active_menu.title,
        "meals": [meal.to_dict() for meal in menu_day.meals],
    }), 200


@menu_bp.route("", methods=["GET"])
@menu_bp.route("/", methods=["GET"])
def get_monthly_menu():
    """Retrieve complete monthly menu recurring cycle."""
    active_menu = MonthlyMenu.query.filter_by(is_active=True).first()
    if not active_menu:
        active_menu = MonthlyMenu.query.first()

    if not active_menu:
        return error_response("No menu cycle found.", 404)

    return jsonify({
        "success": True,
        "menu": active_menu.to_dict(),
    }), 200


@menu_bp.route("/day/<day_of_week>", methods=["GET"])
def get_menu_by_day(day_of_week: str):
    """Retrieve scheduled menu for a specific day of the week (e.g., MONDAY, FRIDAY)."""
    dow = day_of_week.strip().upper()
    active_menu = MonthlyMenu.query.filter_by(is_active=True).first()
    if not active_menu:
        return error_response("Active monthly menu not found.", 404)

    menu_day = MenuDay.query.filter_by(menu_id=active_menu.id, day_of_week=dow).first()
    if not menu_day:
        return error_response(f"No schedule found for day '{dow}'.", 404)

    return jsonify({
        "success": True,
        "dayOfWeek": dow,
        "menuCycle": active_menu.title,
        "meals": [m.to_dict() for m in menu_day.meals],
    }), 200


@menu_bp.route("/items/<menu_item_id>", methods=["PATCH", "DELETE"])
@jwt_required
def manage_menu_item(menu_item_id):
    if not _is_menu_admin():
        return error_response("Administrator access is required to manage menus.", 403)

    menu_item = db.session.get(MenuMealItem, menu_item_id)
    if not menu_item:
        return error_response("Menu item not found.", 404)

    if request.method == "DELETE":
        parent_meal = menu_item.menu_meal
        db.session.delete(menu_item)
        db.session.flush()
        if parent_meal and not parent_meal.items:
            db.session.delete(parent_meal)
        db.session.commit()
        return api_response({"deleted": True, "id": menu_item_id}, message="Menu item deleted.")

    payload = request.get_json(silent=True) or {}
    food = menu_item.food_item
    if payload.get("recalculateNutrition"):
        nutrition = NutritionService.get_food_item_nutrition(food.name)
        if not nutrition:
            return error_response(f"No nutrition profile is available for {food.name}.", 422)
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
        food.category = nutrition["category"]
        food.diet_type = nutrition.get("diet_type", food.diet_type)
        food.nutrition_available = True
        food.description = None
    else:
        name = payload.get("itemName")
        category = payload.get("category")
        if name is not None:
            name = str(name).strip()
            if not name:
                return error_response("Menu item name cannot be empty.", 400)
            duplicate = FoodItem.query.filter(FoodItem.name.ilike(name), FoodItem.id != food.id).first()
            if duplicate:
                menu_item.food_item = duplicate
                food = duplicate
            else:
                food.name = name
        if category is not None:
            category = str(category).strip()
            if not category:
                return error_response("Menu item category cannot be empty.", 400)
            food.category = category
            menu_item.category = category
        nutrition_fields = {
            "calories": "calories",
            "protein": "protein",
            "carbohydrates": "carbohydrates",
            "fat": "fat",
            "fiber": "fiber",
            "servingSize": "serving_size",
        }
        for request_key, model_key in nutrition_fields.items():
            if request_key in payload:
                try:
                    value = float(payload[request_key])
                except (TypeError, ValueError):
                    return error_response(f"{request_key} must be a number.", 400)
                if value < 0:
                    return error_response(f"{request_key} cannot be negative.", 400)
                setattr(food, model_key, value)
                food.nutrition_available = True

    db.session.commit()
    return api_response({"item": menu_item.to_dict()}, message="Menu item updated.")
