import csv
import io
from datetime import datetime

import pandas as pd
from flask import Blueprint, request, jsonify

from backend.models import db, MonthlyMenu, MenuDay, MenuMeal, MenuMealItem, FoodItem
from backend.services.menu_matching_service import MenuMatchingService
from backend.utils.response_helpers import api_response, error_response

menu_bp = Blueprint("menu", __name__, url_prefix="/menu")

DAY_ORDER = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
MEAL_ALIASES = {
    "BREAKFAST": ["breakfast", "bf"],
    "LUNCH": ["lunch", "lun"],
    "SNACKS": ["snacks", "snack", "tea", "evening snack"],
    "DINNER": ["dinner", "dinn"],
}


def _normalize_day(value):
    raw = str(value or "").strip().lower().replace("-", " ").replace("_", " ")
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
        return pd.read_excel(io.BytesIO(data), engine="openpyxl")
    if filename and filename.lower().endswith(".xls"):
        return pd.read_excel(io.BytesIO(data), engine="xlrd")
    if hasattr(data, "seek"):
        data.seek(0)
    return pd.read_excel(io.BytesIO(data), engine="openpyxl")


def _parse_menu_rows_from_dataframe(df):
    if df is None or df.empty:
        raise ValueError("No menu data found in the uploaded file.")

    header_map = {}
    for col in df.columns:
        key = _normalize_header(col)
        header_map[key] = col

    required_columns = ["day", "meal type", "category", "dish name"]
    missing = [c for c in required_columns if c not in header_map]
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")

    rows = []
    seen = set()
    for index, row in df.iterrows():
        day_value = row[header_map["day"]]
        meal_value = row[header_map["meal type"]]
        category_value = row[header_map["category"]]
        dish_value = row[header_map["dish name"]]

        if all((value is None or str(value).strip() == "") for value in [day_value, meal_value, category_value, dish_value]):
            continue

        day = _normalize_day(day_value)
        meal = _normalize_meal(meal_value)
        category = str(category_value).strip()
        dish_name = str(dish_value).strip()

        if not day or not meal or not category or not dish_name:
            raise ValueError(f"Row {index + 2} contains empty cells in Day, Meal Type, Category, or Dish Name.")

        if day not in set(DAY_ORDER):
            raise ValueError(f"Unsupported day value '{day_value}' on row {index + 2}.")

        dedupe_key = (day, meal, category, dish_name)
        if dedupe_key in seen:
            raise ValueError(f"Duplicate menu entry detected for {day} / {meal} / {category} / {dish_name}.")
        seen.add(dedupe_key)
        rows.append({"day": day, "mealType": meal, "category": category, "dishName": dish_name})

    if not rows:
        raise ValueError("No valid menu rows were found after validation.")

    present_days = {row["day"] for row in rows}
    missing_days = [dow for dow in DAY_ORDER if dow not in present_days]
    if missing_days:
        raise ValueError(f"Missing days in uploaded menu: {', '.join(missing_days)}")

    return rows


def _upsert_food_item(name, category):
    food = FoodItem.query.filter_by(name=name).first()
    if food:
        return food

    food = FoodItem(
        name=name,
        category=category,
        diet_type="VEGETARIAN",
        serving_size=100,
        serving_unit="g",
        calories=180,
        protein=6,
        carbohydrates=24,
        fat=6,
        fiber=3,
    )
    db.session.add(food)
    db.session.flush()
    return food


def _replace_monthly_menu(month, year, rows):
    existing = MonthlyMenu.query.filter_by(month=month, year=year).all()
    for menu in existing:
        db.session.delete(menu)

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


@menu_bp.route("/upload", methods=["POST"])
@menu_bp.route("/upload/excel", methods=["POST"])
def upload_menu_excel():
    payload = request.get_json(silent=True) or {}
    if not payload:
        payload = request.form.to_dict() or {}

    month = int(payload.get("month") or datetime.now().month)
    year = int(payload.get("year") or datetime.now().year)

    uploaded_file = None
    if request.files:
        uploaded_file = next((request.files.get(key) for key in ["file", "excelFile", "menuFile", "upload"] if key in request.files), None)

    if uploaded_file is not None and getattr(uploaded_file, "filename", None):
        df = _read_excel_or_csv(uploaded_file, uploaded_file.filename)
    elif payload.get("rows"):
        df = pd.DataFrame(payload["rows"])
    elif payload.get("csvContent"):
        df = pd.read_csv(io.StringIO(str(payload["csvContent"])))
    elif payload.get("excelContent"):
        import base64
        excel_bytes = base64.b64decode(str(payload["excelContent"]))
        df = _read_excel_or_csv(excel_bytes, payload.get("filename", "menu.xlsx"))
    else:
        return error_response("Upload file, CSV content, or rows array is required.", 400)

    try:
        rows = _parse_menu_rows_from_dataframe(df)
        menu = _replace_monthly_menu(month, year, rows)
    except ValueError as exc:
        return error_response(str(exc), 400)
    except Exception as exc:
        return error_response(f"Menu upload failed: {str(exc)}", 500)

    return api_response(
        {"menu": menu.to_dict(), "month": month, "year": year, "itemsStored": len(rows)},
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
