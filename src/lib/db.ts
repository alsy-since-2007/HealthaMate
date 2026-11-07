import {
  User,
  Profile,
  FoodItem,
  MealUploadRecord,
  DailyAnalytics,
  RecommendationItem,
  HealthInsight,
  ConsentPreferences,
} from './types';
import { calculateHealthMetrics } from './health-engine';

// In-Memory Database State that survives across API calls in the server runtime
class HealthMateDatabase {
  private users: Map<string, User> = new Map();
  private foods: Map<string, FoodItem> = new Map();
  private meals: Map<string, MealUploadRecord[]> = new Map();
  private consentRecords: Map<string, ConsentPreferences> = new Map();
  private auditLogs: Array<{ id: string; action: string; details: string; userId?: string; ip?: string; createdAt: string }> = [];

  // --- USERS & PROFILES ---
  public getUserByEmail(email: string): User | undefined {
    return this.users.get(email.trim().toLowerCase());
  }

  public getUserById(id: string): User | undefined {
    for (const user of this.users.values()) {
      if (user.id === id) return user;
    }
    return undefined;
  }

  public getAllUsers(): User[] {
    return Array.from(this.users.values());
  }

  public upsertUser(email: string, name?: string, role: 'STUDENT' | 'ADMIN' | 'MESS_MANAGER' = 'STUDENT'): User {
    const cleanEmail = email.trim().toLowerCase();
    const existing = this.users.get(cleanEmail);

    if (existing) {
      existing.lastLoginAt = new Date().toISOString();
      if (name && !existing.name) existing.name = name;
      return existing;
    }

    const newUser: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      email: cleanEmail,
      name: name || cleanEmail.split('@')[0].toUpperCase(),
      role: cleanEmail.includes('admin') ? 'ADMIN' : role,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };

    this.users.set(cleanEmail, newUser);
    this.logAudit('USER_REGISTERED', `Auto-created account for ${cleanEmail}`, newUser.id);
    return newUser;
  }

  public updateProfile(userId: string, profileInput: Partial<Profile> & { completeOnboarding?: boolean }): Profile {
    const user = this.getUserById(userId);
    if (!user) throw new Error('User not found');

    const currentProfile = user.profile || {
      id: `prof_${userId}`,
      userId,
      onboardingComplete: false,
      age: null,
      gender: null,
      height: null,
      weight: null,
      activityLevel: null,
      waterIntakeTarget: null,
      sleepDuration: null,
      goalType: null,
      dietPreference: null,
      conditions: [],
      allergies: [],
      bmi: null,
      bmiCategory: null,
      bmr: null,
      tdee: null,
      targetCalories: null,
      targetProtein: null,
      targetCarbs: null,
      targetFat: null,
      targetFiber: null,
      healthScore: null,
      nutritionScore: null,
      updatedAt: new Date().toISOString()
    };

    const { completeOnboarding, ...profileUpdates } = profileInput;
    const merged = { ...currentProfile, ...profileUpdates };
    const shouldComplete = completeOnboarding === true || merged.onboardingComplete === true;
    if (!shouldComplete) {
      user.profile = { ...merged, onboardingComplete: false };
      this.users.set(user.email.toLowerCase(), user);
      return user.profile;
    }
    if (
      merged.age == null || merged.gender == null || merged.height == null || merged.weight == null ||
      merged.activityLevel == null || merged.goalType == null
    ) {
      throw new Error('Complete all required onboarding fields before continuing.');
    }

    const metrics = calculateHealthMetrics({
      age: merged.age,
      gender: merged.gender,
      height: merged.height,
      weight: merged.weight,
      activityLevel: merged.activityLevel,
      goalType: merged.goalType
    });

    const updatedProfile: Profile = {
      ...merged,
      onboardingComplete: true,
      ...metrics,
      updatedAt: new Date().toISOString()
    };

    user.profile = updatedProfile;
    this.users.set(user.email.toLowerCase(), user);

    this.logAudit(
      'PROFILE_UPDATED',
      `Health engine recalculated: BMR=${metrics.bmr}, TDEE=${metrics.tdee}, TargetCalories=${metrics.targetCalories}`,
      userId
    );

    return updatedProfile;
  }

  // --- FOOD DATABASE ---
  public getFoodItems(search?: string, category?: string): FoodItem[] {
    let items = Array.from(this.foods.values());

    if (category && category !== 'ALL') {
      items = items.filter(f => f.category.toLowerCase() === category.toLowerCase());
    }

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(f => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q));
    }

    return items;
  }

  public getFoodById(id: string): FoodItem | undefined {
    return this.foods.get(id);
  }

  public upsertFoodItem(food: FoodItem): FoodItem {
    this.foods.set(food.id, food);
    this.logAudit('FOOD_DB_UPDATE', `Added/Updated food item: ${food.name}`);
    return food;
  }

  // --- MEAL UPLOADS & LOGS ---
  public logMeal(userId: string, meal: Omit<MealUploadRecord, 'id' | 'createdAt'>): MealUploadRecord {
    const userMeals = this.meals.get(userId) || [];
    const newRecord: MealUploadRecord = {
      ...meal,
      id: `meal_up_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString()
    };

    userMeals.unshift(newRecord);
    this.meals.set(userId, userMeals);

    this.logAudit(
      'MEAL_UPLOADED',
      `Logged ${meal.mealType} with ${meal.foods.length} items (${Math.round(meal.totalCalories)} kcal, ${Math.round(meal.totalProtein)}g protein)`,
      userId
    );

    return newRecord;
  }

  public getUserMeals(userId: string): MealUploadRecord[] {
    return this.meals.get(userId) || [];
  }

  // --- ANALYTICS ---
  public getWeeklyAnalytics(userId: string): DailyAnalytics[] {
    return [];
  }

  public getInsights(userId: string): HealthInsight[] {
    return [];
  }

  public getRecommendations(userId: string): RecommendationItem[] {
    return [];
  }

  // --- CONSENT & AUDIT ---
  public saveConsent(userIdOrIp: string, consent: ConsentPreferences): void {
    this.consentRecords.set(userIdOrIp, consent);
    this.logAudit('CONSENT_RECORDED', `Updated cookie consent preferences: Essential=${consent.essential}, Analytics=${consent.analytics}`);
  }

  public getConsent(userIdOrIp: string): ConsentPreferences | undefined {
    return this.consentRecords.get(userIdOrIp);
  }

  public logAudit(action: string, details: string, userId?: string, ip?: string): void {
    this.auditLogs.unshift({
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      action,
      details,
      userId,
      ip,
      createdAt: new Date().toISOString()
    });
    // Keep max 200 logs in memory
    if (this.auditLogs.length > 200) {
      this.auditLogs.pop();
    }
  }

  public getAuditLogs(): Array<{ id: string; action: string; details: string; userId?: string; ip?: string; createdAt: string }> {
    return this.auditLogs;
  }
}

// Global Singleton for in-memory database instance
const globalForDb = globalThis as unknown as { __healthmate_db?: HealthMateDatabase };
export const db = globalForDb.__healthmate_db || new HealthMateDatabase();
if (process.env.NODE_ENV !== 'production') globalForDb.__healthmate_db = db;
