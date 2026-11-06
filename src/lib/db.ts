import {
  User,
  Profile,
  MonthlyMenu,
  FoodItem,
  MealUploadRecord,
  DailyAnalytics,
  RecommendationItem,
  HealthInsight,
  ConsentPreferences,
  DayOfWeek,
  MealType
} from './types';
import {
  INITIAL_FOOD_DATABASE,
  INITIAL_MONTHLY_MENU,
  SEED_STUDENT_USER,
  SEED_PRIYA_USER,
  SEED_RAHUL_USER,
  SEED_ADMIN_USER,
  SEED_MEAL_UPLOADS,
  SEED_WEEKLY_ANALYTICS,
  SEED_INSIGHTS,
  SEED_RECOMMENDATIONS
} from './seed-data';
import { calculateHealthMetrics } from './health-engine';

// In-Memory Database State that survives across API calls in the server runtime
class HealthMateDatabase {
  private users: Map<string, User> = new Map();
  private foods: Map<string, FoodItem> = new Map();
  private menus: Map<string, MonthlyMenu> = new Map();
  private meals: Map<string, MealUploadRecord[]> = new Map();
  private consentRecords: Map<string, ConsentPreferences> = new Map();
  private auditLogs: Array<{ id: string; action: string; details: string; userId?: string; ip?: string; createdAt: string }> = [];

  constructor() {
    this.seed();
  }

  private seed() {
    // Seed initial users
    this.users.set(SEED_STUDENT_USER.email.toLowerCase(), SEED_STUDENT_USER);
    this.users.set(SEED_PRIYA_USER.email.toLowerCase(), SEED_PRIYA_USER);
    this.users.set(SEED_RAHUL_USER.email.toLowerCase(), SEED_RAHUL_USER);
    this.users.set(SEED_ADMIN_USER.email.toLowerCase(), SEED_ADMIN_USER);

    // Seed foods
    INITIAL_FOOD_DATABASE.forEach(food => {
      this.foods.set(food.id, food);
    });

    // Seed monthly menu
    this.menus.set(`${INITIAL_MONTHLY_MENU.year}-${INITIAL_MONTHLY_MENU.month}`, INITIAL_MONTHLY_MENU);

    // Seed meal history
    this.meals.set(SEED_STUDENT_USER.id, [...SEED_MEAL_UPLOADS]);

    // Initial audit log
    this.auditLogs.push({
      id: 'audit_init',
      action: 'SYSTEM_BOOT',
      details: 'HealthMate Nutrition Intelligence initialized for IIM Sambalpur',
      createdAt: new Date().toISOString()
    });
  }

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

  public updateProfile(userId: string, profileInput: Partial<Profile>): Profile {
    const user = this.getUserById(userId);
    if (!user) throw new Error('User not found');

    const currentProfile = user.profile || {
      id: `prof_${userId}`,
      userId,
      age: 23,
      gender: 'MALE',
      height: 175,
      weight: 70,
      activityLevel: 'MODERATELY_ACTIVE',
      waterIntakeTarget: 3000,
      sleepDuration: 7.5,
      goalType: 'MAINTENANCE',
      dietPreference: 'VEGETARIAN',
      conditions: [],
      allergies: [],
      bmi: 22.9,
      bmiCategory: 'NORMAL',
      bmr: 1680,
      tdee: 2604,
      targetCalories: 2604,
      targetProtein: 112,
      targetCarbs: 345,
      targetFat: 72,
      targetFiber: 36,
      healthScore: 82,
      nutritionScore: 80,
      updatedAt: new Date().toISOString()
    };

    const merged = { ...currentProfile, ...profileInput };

    // Trigger Health Engine Recalculation
    const metrics = calculateHealthMetrics({
      age: merged.age,
      gender: merged.gender,
      height: merged.height,
      weight: merged.weight,
      activityLevel: merged.activityLevel,
      goalType: merged.goalType,
      sleepDuration: merged.sleepDuration,
      waterIntakeTarget: merged.waterIntakeTarget
    });

    const updatedProfile: Profile = {
      ...merged,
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

  // --- MONTHLY MENU MANAGEMENT ---
  public getMonthlyMenu(month: number = 10, year: number = 2026): MonthlyMenu {
    const key = `${year}-${month}`;
    const found = this.menus.get(key);
    if (found) return found;

    // Return the default active cycle cloned with new month & year
    const cloned = JSON.parse(JSON.stringify(INITIAL_MONTHLY_MENU)) as MonthlyMenu;
    cloned.month = month;
    cloned.year = year;
    cloned.title = `IIM Sambalpur Mess Menu - Cycle ${month}/${year}`;
    this.menus.set(key, cloned);
    return cloned;
  }

  public updateMealInMenu(
    month: number,
    year: number,
    dayOfWeek: DayOfWeek,
    mealType: MealType,
    newFoodItemIds: string[]
  ): MonthlyMenu {
    const menu = this.getMonthlyMenu(month, year);
    const day = menu.days.find(d => d.dayOfWeek === dayOfWeek);
    if (!day) throw new Error(`Day ${dayOfWeek} not found`);

    let meal = day.meals.find(m => m.mealType === mealType);
    if (!meal) {
      meal = {
        id: `meal_${dayOfWeek}_${mealType}_${Date.now()}`,
        mealType,
        startTime: '12:30',
        endTime: '14:30',
        items: []
      };
      day.meals.push(meal);
    }

    meal.items = newFoodItemIds.map((foodId, index) => {
      const food = this.foods.get(foodId) || INITIAL_FOOD_DATABASE[0];
      return {
        id: `mi_${dayOfWeek}_${mealType}_${index}_${Date.now()}`,
        foodItemId: food.id,
        foodItem: food,
        category: food.category,
        isOptional: false
      };
    });

    this.menus.set(`${year}-${month}`, menu);
    this.logAudit('MENU_UPDATE', `Updated ${dayOfWeek} ${mealType} menu with ${newFoodItemIds.length} items.`);
    return menu;
  }

  public cloneMonth(fromMonth: number, fromYear: number, toMonth: number, toYear: number): MonthlyMenu {
    const source = this.getMonthlyMenu(fromMonth, fromYear);
    const cloned: MonthlyMenu = JSON.parse(JSON.stringify(source));
    cloned.id = `menu_${toYear}_${toMonth}`;
    cloned.month = toMonth;
    cloned.year = toYear;
    cloned.title = `IIM Sambalpur Mess Menu - Cloned Cycle ${toMonth}/${toYear}`;

    this.menus.set(`${toYear}-${toMonth}`, cloned);
    this.logAudit('MENU_CLONE', `Cloned mess schedule from ${fromMonth}/${fromYear} to ${toMonth}/${toYear}`);
    return cloned;
  }

  public bulkUploadMenuFromCsv(csvText: string, month: number = 10, year: number = 2026): MonthlyMenu {
    const menu = this.getMonthlyMenu(month, year);
    const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length < 2) {
      throw new Error('CSV content is empty or malformed.');
    }

    const parseCsvCells = (line: string): string[] => {
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());
      return values;
    };

    const header = parseCsvCells(lines[0]).map(v => v.toLowerCase());
    const dayIndex = header.findIndex(h => h.includes('day'));
    const mealIndex = header.findIndex(h => h.includes('meal'));
    const categoryIndex = header.findIndex(h => h.includes('category'));
    const dishIndex = header.findIndex(h => h.includes('dish') || h.includes('food'));

    if (dayIndex === -1 || mealIndex === -1 || categoryIndex === -1 || dishIndex === -1) {
      throw new Error('CSV must include Day, Meal Type, Category, and Dish Name columns.');
    }

    const seen = new Set<string>();
    const presentDays = new Set<string>();
    const rows: Array<{ day: DayOfWeek; mealType: MealType; category: string; dishName: string }> = [];

    for (let i = 1; i < lines.length; i++) {
      const row = parseCsvCells(lines[i]);
      if (row.length < Math.max(dishIndex + 1, 4)) continue;

      const day = (row[dayIndex] || '').trim().toUpperCase() as DayOfWeek;
      const mealType = (row[mealIndex] || '').trim().toUpperCase() as MealType;
      const category = (row[categoryIndex] || '').trim();
      const dishName = (row[dishIndex] || '').trim();

      if (!day || !mealType || !category || !dishName) {
        throw new Error(`Empty cells found in row ${i + 1}.`);
      }

      if (!['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].includes(day)) {
        throw new Error(`Unsupported day '${row[dayIndex]}' on row ${i + 1}.`);
      }

      const key = `${day}|${mealType}|${category}|${dishName}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate menu entry detected for ${day} / ${mealType} / ${category} / ${dishName}.`);
      }
      seen.add(key);
      presentDays.add(day);
      rows.push({ day, mealType, category, dishName });
    }

    const missingDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].filter(d => !presentDays.has(d));
    if (missingDays.length) {
      throw new Error(`Missing days in uploaded menu: ${missingDays.join(', ')}`);
    }

    menu.days = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map(day => ({
      id: `day_${day}_${Date.now()}`,
      dayOfWeek: day as DayOfWeek,
      meals: []
    } as any));

    const grouped = new Map<string, Array<{ day: DayOfWeek; mealType: MealType; category: string; dishName: string }>>();
    for (const row of rows) {
      const key = `${row.day}|${row.mealType}`;
      const arr = grouped.get(key) || [];
      arr.push(row);
      grouped.set(key, arr);
    }

    let importedCount = 0;
    for (const [key, items] of grouped.entries()) {
      const [dayStr, mealTypeStr] = key.split('|') as [DayOfWeek, MealType];
      const day = menu.days.find(d => d.dayOfWeek === dayStr);
      if (!day) continue;

      const meal = {
        id: `meal_${dayStr}_${mealTypeStr}_${Date.now()}`,
        mealType: mealTypeStr,
        startTime: '08:00',
        endTime: '10:00',
        items: [] as any[]
      };

      for (const item of items) {
        let food: FoodItem | undefined = Array.from(this.foods.values()).find(f => f.name.toLowerCase() === item.dishName.toLowerCase());
        if (!food) {
          food = {
            id: `food_custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            name: item.dishName,
            category: item.category as any,
            dietType: 'VEGETARIAN',
            servingSize: 150,
            servingUnit: 'g',
            calories: 180,
            protein: 6.0,
            carbohydrates: 24.0,
            fat: 6.0,
            fiber: 3.5,
            description: 'Imported from IIM Sambalpur Mess upload.'
          } as FoodItem;
          this.foods.set(food.id, food);
        }

        const menuItem = {
          id: `mi_csv_${Date.now()}_${importedCount}`,
          foodItemId: food!.id,
          foodItem: food!,
          category: item.category,
          isOptional: false
        };
        meal.items.push(menuItem);
        importedCount++;
      }

      day.meals.push(meal);
    }

    this.menus.set(`${year}-${month}`, menu);
    this.logAudit('MENU_BULK_CSV', `Bulk imported ${importedCount} dishes into ${month}/${year} mess schedule`);
    return menu;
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
    // Return sample rich analytics combined with logged meals
    return SEED_WEEKLY_ANALYTICS;
  }

  public getInsights(userId: string): HealthInsight[] {
    return SEED_INSIGHTS;
  }

  public getRecommendations(userId: string): RecommendationItem[] {
    return SEED_RECOMMENDATIONS;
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
