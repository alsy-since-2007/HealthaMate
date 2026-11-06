import { DailyAnalytics, DayOfWeek, Profile, RecommendationItem, MonthlyMenu, MealType } from './types';
import { INITIAL_MONTHLY_MENU } from './seed-data';

export interface PersonalizationInput {
  profile: Profile;
  todayIntake: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    waterIntakeMl?: number;
  };
  currentDayOfWeek: DayOfWeek;
  nextDayOfWeek: DayOfWeek;
  nextMealType: MealType;
  menu?: MonthlyMenu;
}

export function generatePersonalizedRecommendations(
  input: PersonalizationInput
): RecommendationItem[] {
  const { profile, todayIntake, currentDayOfWeek, nextDayOfWeek, nextMealType, menu = INITIAL_MONTHLY_MENU } = input;
  const recommendations: RecommendationItem[] = [];

  const calorieDiff = todayIntake.calories - profile.targetCalories;
  const proteinDiff = profile.targetProtein - todayIntake.protein;
  const fiberDiff = profile.targetFiber - todayIntake.fiber;

  // 1. Calorie Balance & Goal Tracking Alert
  if (profile.goalType === 'WEIGHT_LOSS' || profile.goalType === 'FAT_LOSS') {
    if (calorieDiff > 250) {
      recommendations.push({
        id: `rec_cal_${Date.now()}_1`,
        category: 'CALORIE_ALERT',
        title: `Calorie Surplus Alert (+${Math.round(calorieDiff)} kcal)`,
        message: `Your daily calorie target is ${profile.targetCalories} kcal. Current intake is ${Math.round(todayIntake.calories)} kcal (excess of ${Math.round(calorieDiff)} kcal). Recommendation: Skip dessert tonight and reduce rice to half a serving at ${nextMealType}.`,
        priority: 'HIGH',
        createdAt: new Date().toISOString(),
        actionText: 'Adjust Tray'
      });
    } else if (calorieDiff < -600 && (nextMealType === 'DINNER' || nextMealType === 'SNACKS')) {
      recommendations.push({
        id: `rec_cal_${Date.now()}_2`,
        category: 'CALORIE_ALERT',
        title: `Under-Fueling Warning (${Math.round(Math.abs(calorieDiff))} kcal remaining)`,
        message: `You have consumed only ${Math.round(todayIntake.calories)} kcal of your ${profile.targetCalories} kcal target. Severe deficits can induce muscle catabolism. Ensure you consume a balanced dinner with complex carbs and lentils.`,
        priority: 'NORMAL',
        createdAt: new Date().toISOString()
      });
    }
  } else if (profile.goalType === 'MUSCLE_GAIN' || profile.goalType === 'WEIGHT_GAIN') {
    if (calorieDiff < -400) {
      recommendations.push({
        id: `rec_gain_${Date.now()}`,
        category: 'CALORIE_ALERT',
        title: `Calorie Deficit Warning for Muscle Hypertrophy`,
        message: `You are currently ${Math.round(Math.abs(calorieDiff))} kcal below your muscle-gain target of ${profile.targetCalories} kcal. Include an extra serving of paneer/curd and an extra roti at dinner.`,
        priority: 'HIGH',
        createdAt: new Date().toISOString()
      });
    }
  }

  // 2. Protein Deficit Cross-Referencing Tomorrow's/Next Meal Menu
  if (proteinDiff > 25) {
    // Look up upcoming protein-rich items on next day or next meal
    const nextDayMenu = menu.days.find(d => d.dayOfWeek === nextDayOfWeek);
    const proteinItems: string[] = [];

    nextDayMenu?.meals.forEach(m => {
      m.items.forEach(it => {
        if (it.foodItem.category === 'Paneer' || it.foodItem.category === 'Non-Veg' || it.foodItem.protein >= 8) {
          proteinItems.push(it.foodItem.name);
        }
      });
    });

    const dishSuggestions = proteinItems.slice(0, 2).join(' and ') || 'Paneer Lababdar and Dal';

    recommendations.push({
      id: `rec_prot_${Date.now()}`,
      category: 'PROTEIN_DEFICIT',
      title: `Protein Gap: ${Math.round(proteinDiff)}g Remaining`,
      message: `Your target is ${profile.targetProtein}g protein; you have consumed ${Math.round(todayIntake.protein)}g (deficit of ${Math.round(proteinDiff)}g). Upcoming menu contains: ${dishSuggestions}. Recommendation: Take an additional serving of ${dishSuggestions} to hit your goal.`,
      priority: 'HIGH',
      createdAt: new Date().toISOString(),
      actionText: 'View High-Protein Items'
    });
  }

  // 3. Medical Conditions Intelligence
  const conditionNames = profile.conditions.map(c => c.name.toLowerCase());

  // Diabetes / Insulin Sensitivity
  if (conditionNames.some(c => c.includes('diabet') || c.includes('pcos') || c.includes('insulin'))) {
    if (todayIntake.carbs > profile.targetCarbs * 0.9) {
      recommendations.push({
        id: `rec_diab_${Date.now()}`,
        category: 'MEDICAL_CAUTION',
        title: 'Glycemic Load Management (Diabetic/PCOS Care)',
        message: `Carbohydrate consumption has reached ${Math.round(todayIntake.carbs)}g. Recommendation: Strictly avoid mess desserts (e.g. Gulab Jamun/Kheer) tonight and request green salad and cucumbers first to blunt postprandial glucose spikes.`,
        priority: 'HIGH',
        createdAt: new Date().toISOString()
      });
    }
  }

  // Hypertension / High Blood Pressure
  if (conditionNames.some(c => c.includes('hypertens') || c.includes('blood pressure'))) {
    recommendations.push({
      id: `rec_hyp_${Date.now()}`,
      category: 'MEDICAL_CAUTION',
      title: 'Sodium & Electrolyte Guidance',
      message: 'Keep sodium levels controlled by avoiding extra table salt, processed pickles, and excessive papad from the mess condiment counter today.',
      priority: 'NORMAL',
      createdAt: new Date().toISOString()
    });
  }

  // High Cholesterol
  if (conditionNames.some(c => c.includes('cholesterol') || c.includes('lipid') || c.includes('heart'))) {
    recommendations.push({
      id: `rec_chol_${Date.now()}`,
      category: 'MEDICAL_CAUTION',
      title: 'Lipid Health Recommendation',
      message: 'Choose plain tawa roti (phulka) over butter-brushed roti/naan and favor vegetable dals over heavy cream-based gravies.',
      priority: 'NORMAL',
      createdAt: new Date().toISOString()
    });
  }

  // 4. Fiber Intake Deficit Alert
  if (fiberDiff > 8) {
    recommendations.push({
      id: `rec_fib_${Date.now()}`,
      category: 'MENU_TIP',
      title: `Fiber Support (${Math.round(todayIntake.fiber)}g / ${profile.targetFiber}g target)`,
      message: `Your digestive health target requires ${Math.round(fiberDiff)}g more dietary fiber today. Make sure to take a full bowl of fresh green cucumber-carrot salad and sprouts at dinner.`,
      priority: 'NORMAL',
      createdAt: new Date().toISOString()
    });
  }

  // 5. Allergy Cross-Reference Check for Today's Mess Menu
  if (profile.allergies.length > 0) {
    const userAllergens = profile.allergies.map(a => a.name.toLowerCase());
    const dayMenu = menu.days.find(d => d.dayOfWeek === currentDayOfWeek);
    const flaggedItems: string[] = [];

    dayMenu?.meals.forEach(m => {
      m.items.forEach(it => {
        const foodName = it.foodItem.name.toLowerCase();
        const desc = (it.foodItem.description || '').toLowerCase();
        for (const allergen of userAllergens) {
          if (foodName.includes(allergen) || desc.includes(allergen)) {
            flaggedItems.push(`${it.foodItem.name} (${m.mealType})`);
          }
        }
      });
    });

    if (flaggedItems.length > 0) {
      recommendations.push({
        id: `rec_all_${Date.now()}`,
        category: 'MEDICAL_CAUTION',
        title: `Allergen Notice in Today's Menu`,
        message: `Caution: Today's mess schedule serves items flagged for your allergies: ${flaggedItems.slice(0, 3).join(', ')}. Ask the mess serving staff for allergy-safe alternatives.`,
        priority: 'HIGH',
        createdAt: new Date().toISOString()
      });
    }
  }

  return recommendations;
}
