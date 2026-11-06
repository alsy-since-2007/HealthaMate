import uuid
import json
from datetime import datetime, timezone
from backend.models import db


class HealthScoreLog(db.Model):
    """Daily HealthMate Health Score (0-100) evaluation and clinical breakdown."""
    
    __tablename__ = "health_score_logs"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date = db.Column(db.String(10), nullable=False, index=True)  # YYYY-MM-DD
    
    overall_score = db.Column(db.Integer, nullable=False, default=80)  # 0 - 100
    calorie_score = db.Column(db.Integer, default=85)
    protein_score = db.Column(db.Integer, default=80)
    fiber_score = db.Column(db.Integer, default=75)
    diversity_score = db.Column(db.Integer, default=85)
    timing_score = db.Column(db.Integer, default=80)
    hydration_score = db.Column(db.Integer, default=85)
    goal_alignment_score = db.Column(db.Integer, default=85)
    
    explanation = db.Column(db.Text, nullable=True)
    improvement_suggestions = db.Column(db.Text, nullable=True)  # JSON array of suggestions
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        suggestions = []
        if self.improvement_suggestions:
            try:
                suggestions = json.loads(self.improvement_suggestions)
            except Exception:
                suggestions = [self.improvement_suggestions]
                
        return {
            "id": self.id,
            "userId": self.user_id,
            "date": self.date,
            "overallScore": self.overall_score,
            "subscores": {
                "calories": self.calorie_score,
                "protein": self.protein_score,
                "fiber": self.fiber_score,
                "diversity": self.diversity_score,
                "timing": self.timing_score,
                "hydration": self.hydration_score,
                "goalAlignment": self.goal_alignment_score,
            },
            "explanation": self.explanation,
            "improvementSuggestions": suggestions,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }


class MealScoreLog(db.Model):
    """Meal-Specific Health Score (0-100) with explainable reasons."""
    
    __tablename__ = "meal_score_logs"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    meal_history_id = db.Column(db.String(36), db.ForeignKey("meal_history.id", ondelete="CASCADE"), nullable=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    meal_type = db.Column(db.String(20), nullable=False, default="LUNCH")
    
    score = db.Column(db.Integer, nullable=False, default=85)  # 0 - 100
    reasons = db.Column(db.Text, nullable=True)  # JSON list of badges, e.g. ["Good Protein ✅", "High Carbs ⚠️"]
    feedback = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        reasons_list = []
        if self.reasons:
            try:
                reasons_list = json.loads(self.reasons)
            except Exception:
                reasons_list = [self.reasons]
                
        return {
            "id": self.id,
            "mealHistoryId": self.meal_history_id,
            "userId": self.user_id,
            "mealType": self.meal_type,
            "score": self.score,
            "reasons": reasons_list,
            "feedback": self.feedback,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }


class HydrationLog(db.Model):
    """Daily Hydration Tracking Record."""
    
    __tablename__ = "hydration_logs"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date = db.Column(db.String(10), nullable=False, index=True)  # YYYY-MM-DD
    
    amount_ml = db.Column(db.Float, nullable=False, default=250.0)
    target_ml = db.Column(db.Float, default=3000.0)
    score = db.Column(db.Integer, default=80)  # 0 - 100
    logged_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "userId": self.user_id,
            "date": self.date,
            "amountMl": self.amount_ml,
            "targetMl": self.target_ml,
            "score": self.score,
            "loggedAt": self.logged_at.isoformat() if self.logged_at else None,
        }


class SleepLog(db.Model):
    """Sleep Tracking & Recovery Impact Record."""
    
    __tablename__ = "sleep_logs"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date = db.Column(db.String(10), nullable=False, index=True)  # YYYY-MM-DD
    
    duration_hours = db.Column(db.Float, nullable=False, default=7.5)
    quality = db.Column(db.String(20), default="GOOD")  # POOR, FAIR, GOOD, EXCELLENT
    recovery_score = db.Column(db.Integer, default=85)  # 0 - 100
    notes = db.Column(db.Text, nullable=True)
    logged_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "userId": self.user_id,
            "date": self.date,
            "durationHours": self.duration_hours,
            "quality": self.quality,
            "recoveryScore": self.recovery_score,
            "notes": self.notes,
            "loggedAt": self.logged_at.isoformat() if self.logged_at else None,
        }


class WeightLog(db.Model):
    """Weight Trend and Body Composition Log."""
    
    __tablename__ = "weight_logs"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    weight_kg = db.Column(db.Float, nullable=False)
    bmi = db.Column(db.Float, nullable=True)
    logged_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "userId": self.user_id,
            "weightKg": round(self.weight_kg, 1),
            "bmi": round(self.bmi, 1) if self.bmi else None,
            "loggedAt": self.logged_at.isoformat() if self.logged_at else None,
        }


class NutritionDeficiency(db.Model):
    """Nutritional Gaps & Deficiency Warning Model."""
    
    __tablename__ = "nutrition_deficiencies"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    nutrient_name = db.Column(db.String(50), nullable=False)  # Protein, Fiber, Iron, Calcium
    severity = db.Column(db.String(20), default="MODERATE")  # MILD, MODERATE, SEVERE
    daily_deficit_amount = db.Column(db.Float, default=0.0)
    unit = db.Column(db.String(10), default="g")
    recommended_foods = db.Column(db.Text, nullable=True)  # JSON array
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        recs = []
        if self.recommended_foods:
            try:
                recs = json.loads(self.recommended_foods)
            except Exception:
                recs = [self.recommended_foods]
        return {
            "id": self.id,
            "nutrientName": self.nutrient_name,
            "severity": self.severity,
            "dailyDeficitAmount": self.daily_deficit_amount,
            "unit": self.unit,
            "recommendedFoods": recs,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }


class FoodWasteRecord(db.Model):
    """Before & After Meal Image Comparison and Food Waste Analytics."""
    
    __tablename__ = "food_waste_records"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    meal_history_id = db.Column(db.String(36), db.ForeignKey("meal_history.id", ondelete="SET NULL"), nullable=True)
    
    before_image_url = db.Column(db.String(255), nullable=True)
    after_image_url = db.Column(db.String(255), nullable=True)
    
    initial_weight_grams = db.Column(db.Float, default=500.0)
    remaining_weight_grams = db.Column(db.Float, default=50.0)
    consumed_weight_grams = db.Column(db.Float, default=450.0)
    waste_percentage = db.Column(db.Float, default=10.0)
    waste_score = db.Column(db.Integer, default=90)  # 0-100 (100 = 0% waste)
    feedback = db.Column(db.Text, nullable=True)
    logged_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "userId": self.user_id,
            "mealHistoryId": self.meal_history_id,
            "beforeImageUrl": self.before_image_url,
            "afterImageUrl": self.after_image_url,
            "initialWeightGrams": round(self.initial_weight_grams, 1),
            "remainingWeightGrams": round(self.remaining_weight_grams, 1),
            "consumedWeightGrams": round(self.consumed_weight_grams, 1),
            "wastePercentage": round(self.waste_percentage, 1),
            "wasteScore": self.waste_score,
            "feedback": self.feedback,
            "loggedAt": self.logged_at.isoformat() if self.logged_at else None,
        }


class UserStreak(db.Model):
    """Gamification Streak Tracking Record."""
    
    __tablename__ = "user_streaks"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    healthy_streak = db.Column(db.Integer, default=1)
    protein_streak = db.Column(db.Integer, default=1)
    hydration_streak = db.Column(db.Integer, default=1)
    last_activity_date = db.Column(db.String(10), nullable=True)
    
    def to_dict(self) -> dict:
        return {
            "userId": self.user_id,
            "healthyStreakDays": self.healthy_streak,
            "proteinStreakDays": self.protein_streak,
            "hydrationStreakDays": self.hydration_streak,
            "lastActivityDate": self.last_activity_date,
        }


class Achievement(db.Model):
    """Gamification Badges and Milestone Achievements."""
    
    __tablename__ = "achievements"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    badge_key = db.Column(db.String(50), nullable=False)  # BALANCED_DIET_PRO, PROTEIN_CHAMP, ZERO_WASTE_HERO
    badge_title = db.Column(db.String(100), nullable=False)
    badge_description = db.Column(db.Text, nullable=True)
    icon = db.Column(db.String(50), default="Award")
    unlocked_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "badgeKey": self.badge_key,
            "badgeTitle": self.badge_title,
            "badgeDescription": self.badge_description,
            "icon": self.icon,
            "unlockedAt": self.unlocked_at.isoformat() if self.unlocked_at else None,
        }


class AIChatMessage(db.Model):
    """AI Nutrition Coach Conversation History."""
    
    __tablename__ = "ai_chat_messages"
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = db.Column(db.String(20), nullable=False)  # USER, ASSISTANT, SYSTEM
    content = db.Column(db.Text, nullable=False)
    context_metadata = db.Column(db.Text, nullable=True)  # JSON of referenced meal, goal, or future menu
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    def to_dict(self) -> dict:
        meta = None
        if self.context_metadata:
            try:
                meta = json.loads(self.context_metadata)
            except Exception:
                meta = self.context_metadata
                
        return {
            "id": self.id,
            "userId": self.user_id,
            "role": self.role,
            "content": self.content,
            "contextMetadata": meta,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }
