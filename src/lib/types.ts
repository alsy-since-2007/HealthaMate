// HealthMate Domain Types & Interfaces

export type Role = 'STUDENT' | 'ADMIN' | 'MESS_MANAGER';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type DietPreference = 'VEGETARIAN' | 'EGGETARIAN' | 'NON_VEGETARIAN';
export type ActivityLevel = 'SEDENTARY' | 'LIGHTLY_ACTIVE' | 'MODERATELY_ACTIVE' | 'VERY_ACTIVE' | 'EXTREMELY_ACTIVE';
export type GoalType = 'WEIGHT_LOSS' | 'WEIGHT_GAIN' | 'FAT_LOSS' | 'MUSCLE_GAIN';
export type MealType = 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface HealthCondition {
  id: string;
  name: string; // Diabetes, Hypertension, Thyroid, PCOS, High Cholesterol, Kidney Disease, Heart Disease, Digestive Disorders
  severity?: 'MILD' | 'MODERATE' | 'SEVERE';
  notes?: string;
}

export interface Allergy {
  id: string;
  name: string; // Milk, Gluten, Soy, Peanuts, Egg, Tree Nuts, Other
}

export interface Profile {
  id: string;
  userId: string;
  onboardingComplete?: boolean;
  age: number | null;
  gender: Gender | null;
  dateOfBirth?: string;
  height: number | null; // in cm
  weight: number | null; // in kg
  activityLevel: ActivityLevel | null;
  waterIntakeTarget: number | null; // in ml
  sleepDuration: number | null; // in hours
  goalType: GoalType | null;
  dietPreference: DietPreference | null;
  religiousPreference?: string | null;
  favoriteFoods?: Array<{ id?: string; foodName: string; isDisliked?: boolean } | string>;
  dislikedFoods?: Array<{ id?: string; foodName: string; isDisliked?: boolean } | string>;

  // Health Engine Output
  bmi: number | null;
  bmiCategory: 'UNDERWEIGHT' | 'NORMAL' | 'OVERWEIGHT' | 'OBESE' | null;
  bmr: number | null; // kcal
  tdee: number | null; // kcal
  targetCalories: number | null;
  targetProtein: number | null; // g
  targetCarbs: number | null; // g
  targetFat: number | null; // g
  targetFiber: number | null; // g

  healthScore: number | null; // 0-100
  nutritionScore: number | null; // 0-100

  conditions: HealthCondition[];
  allergies: Allergy[];
  updatedAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  rollNumber?: string | null;
  role: Role;
  createdAt: string;
  lastLoginAt?: string;
  profile?: Profile;
}

export interface FoodItem {
  id: string;
  name: string;
  category: 'Rice' | 'Dal' | 'Sabji' | 'Paneer' | 'Non-Veg' | 'Bread' | 'Dairy' | 'Snack' | 'Dessert' | 'Salad';
  dietType: DietPreference;
  servingSize: number; // in grams or ml
  servingUnit: string; // g, ml, piece, cup
  calories: number; // kcal
  nutritionAvailable?: boolean;
  protein: number; // g
  carbohydrates: number; // g
  fat: number; // g
  fiber: number; // g
  sodium?: number; // mg
  potassium?: number; // mg
  calcium?: number; // mg
  iron?: number; // mg
  sugar?: number; // g
  description?: string;
  imageUrl?: string;
}

export interface MenuMealItem {
  id: string;
  foodItemId: string;
  foodItem: FoodItem;
  category: string;
  isOptional: boolean;
  sourceDish?: string | null;
}

export interface MenuMeal {
  id: string;
  mealType: MealType;
  startTime: string; // "07:30"
  endTime: string; // "09:30"
  items: MenuMealItem[];
}

export interface MenuDay {
  id: string;
  dayOfWeek: DayOfWeek;
  meals: MenuMeal[];
}

export interface MonthlyMenu {
  id: string;
  month: number;
  year: number;
  title: string;
  isActive: boolean;
  days: MenuDay[];
}

export interface DetectedFoodPrediction {
  boxId: string;
  genericClass: string; // e.g. "Rice", "Dal", "Paneer", "Bread", "Curd"
  confidence: number; // 0.0 - 1.0
  coordinates: {
    x: number; // percentage 0-100
    y: number;
    width: number;
    height: number;
  };
  estimatedWeight: number; // in grams
  estimatedDepthMm: number; // depth estimate from depth sensor/monocular depth
  areaCm2: number; // calculated area on tray compartment
  mappedFoodItem?: FoodItem;
}

export interface MealFoodItem {
  foodItemId: string;
  foodName: string;
  genericClass?: string;
  servingWeight: number; // in grams
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface MealUploadRecord {
  id: string;
  userId: string;
  mealType: MealType;
  imageUrl?: string;
  createdAt: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  foods: MealFoodItem[];
  aiConfidence?: number;
  trayType: string;
}

export interface RecommendationItem {
  id: string;
  title: string;
  message: string;
  category: 'CALORIE_ALERT' | 'PROTEIN_DEFICIT' | 'MEDICAL_CAUTION' | 'MENU_TIP' | 'HYDRATION' | 'MILESTONE';
  priority: 'HIGH' | 'NORMAL' | 'LOW';
  createdAt: string;
  actionText?: string;
}

export interface HealthInsight {
  id: string;
  metric: 'PROTEIN' | 'CALORIES' | 'FIBER' | 'SCORE' | 'HYDRATION';
  trend: 'UP' | 'DOWN' | 'STABLE';
  percentageChange?: number;
  title: string;
  description: string;
  impact: 'POSITIVE' | 'NEUTRAL' | 'ATTENTION';
}

export interface DailyAnalytics {
  date: string;
  calories: number;
  targetCalories: number | null;
  protein: number;
  targetProtein: number | null;
  carbs: number;
  targetCarbs: number | null;
  fat: number;
  targetFat: number | null;
  fiber: number;
  targetFiber: number | null;
  waterIntakeMl: number | null;
  targetWaterMl: number | null;
  nutritionScore: number | null;
}

export interface ConsentPreferences {
  essential: boolean;
  analytics: boolean;
  personalization: boolean;
  updatedAt: string;
}
