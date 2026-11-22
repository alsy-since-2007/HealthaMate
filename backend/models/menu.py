import uuid
from datetime import datetime, timezone
from models import db


class MonthlyMenu(db.Model):
    """Monthly Recurring Mess Menu Cycle Model."""
    
    __tablename__ = "monthly_menus"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    month = db.Column(db.Integer, nullable=False)  # 1 - 12
    year = db.Column(db.Integer, nullable=False)   # e.g., 2026
    title = db.Column(db.String(150), nullable=False, default="IIM Sambalpur Student Mess Menu")
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    
    # Relationships
    days = db.relationship("MenuDay", back_populates="menu", cascade="all, delete-orphan")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "month": self.month,
            "year": self.year,
            "title": self.title,
            "isActive": self.is_active,
            "days": [day.to_dict() for day in self.days],
        }


class MenuDay(db.Model):
    """Daily Menu Day Model (Monday through Sunday)."""
    
    __tablename__ = "menu_days"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    menu_id = db.Column(db.String(36), db.ForeignKey("monthly_menus.id", ondelete="CASCADE"), nullable=False)
    day_of_week = db.Column(db.String(15), nullable=False)  # MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY
    
    # Relationships
    menu = db.relationship("MonthlyMenu", back_populates="days")
    meals = db.relationship("MenuMeal", back_populates="menu_day", cascade="all, delete-orphan")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "dayOfWeek": self.day_of_week,
            "meals": [meal.to_dict() for meal in self.meals],
        }


class MenuMeal(db.Model):
    """Specific Meal Slot within a Day (Breakfast, Lunch, Snacks, Dinner)."""
    
    __tablename__ = "menu_meals"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    menu_day_id = db.Column(db.String(36), db.ForeignKey("menu_days.id", ondelete="CASCADE"), nullable=False)
    meal_type = db.Column(db.String(20), nullable=False)  # BREAKFAST, LUNCH, SNACKS, DINNER
    start_time = db.Column(db.String(10), nullable=True)  # e.g., "07:30"
    end_time = db.Column(db.String(10), nullable=True)    # e.g., "09:30"
    
    # Relationships
    menu_day = db.relationship("MenuDay", back_populates="meals")
    items = db.relationship("MenuMealItem", back_populates="menu_meal", cascade="all, delete-orphan")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "mealType": self.meal_type,
            "startTime": self.start_time,
            "endTime": self.end_time,
            "items": [item.to_dict() for item in self.items],
        }


class MenuMealItem(db.Model):
    """Food Item Assignment in a Meal Slot."""
    
    __tablename__ = "menu_meal_items"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    menu_meal_id = db.Column(db.String(36), db.ForeignKey("menu_meals.id", ondelete="CASCADE"), nullable=False)
    food_item_id = db.Column(db.String(36), db.ForeignKey("food_items.id", ondelete="CASCADE"), nullable=False)
    category = db.Column(db.String(50), nullable=False)  # Rice, Dal, Vegetable, Bread, Dairy, Dessert, Non-Veg
    is_optional = db.Column(db.Boolean, default=False)
    source_dish = db.Column(db.String(200), nullable=True)
    
    # Relationships
    menu_meal = db.relationship("MenuMeal", back_populates="items")
    food_item = db.relationship("FoodItem", back_populates="menu_meal_items")
    detected_meals = db.relationship("DetectedMeal", back_populates="menu_item")
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "foodItemId": self.food_item_id,
            "category": self.category,
            "isOptional": self.is_optional,
            "sourceDish": self.source_dish,
            "foodItem": self.food_item.to_dict() if self.food_item else None,
        }
