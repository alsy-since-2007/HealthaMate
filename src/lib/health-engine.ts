import { ActivityLevel, Gender, GoalType, Profile } from './types';

export interface HealthEngineInput {
  age: number;
  gender: Gender;
  height: number; // in cm
  weight: number; // in kg
  activityLevel: ActivityLevel;
  goalType: GoalType;
}

export interface HealthEngineOutput {
  bmi: number;
  bmiCategory: 'UNDERWEIGHT' | 'NORMAL' | 'OVERWEIGHT' | 'OBESE';
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  targetFiber: number;
  healthScore: number;
  nutritionScore?: number;
}

export function calculateHealthMetrics(input: HealthEngineInput): HealthEngineOutput {
  const { age, gender, height, weight, activityLevel, goalType } = input;

  if (
    !Number.isFinite(age) || age <= 0 ||
    !Number.isFinite(height) || height <= 0 ||
    !Number.isFinite(weight) || weight <= 0
  ) {
    throw new Error('Age, height, and weight must be valid positive numbers.');
  }
  if (!['MALE', 'FEMALE', 'OTHER'].includes(gender)) {
    throw new Error('A valid gender is required to calculate health metrics.');
  }
  if (!['WEIGHT_LOSS', 'WEIGHT_GAIN', 'FAT_LOSS', 'MUSCLE_GAIN'].includes(goalType)) {
    throw new Error('A valid goal is required to calculate health metrics.');
  }

  // 1. BMI calculation
  const heightInMeters = height / 100;
  const bmiRaw = weight / (heightInMeters * heightInMeters);
  const bmi = Math.round(bmiRaw * 10) / 10;

  let bmiCategory: 'UNDERWEIGHT' | 'NORMAL' | 'OVERWEIGHT' | 'OBESE' = 'NORMAL';
  if (bmi < 18.5) bmiCategory = 'UNDERWEIGHT';
  else if (bmi < 25) bmiCategory = 'NORMAL';
  else if (bmi < 30) bmiCategory = 'OVERWEIGHT';
  else bmiCategory = 'OBESE';

  // 2. BMR calculation (Mifflin-St Jeor Equation)
  let bmrRaw = 10 * weight + 6.25 * height - 5 * age;
  if (gender === 'MALE') {
    bmrRaw += 5;
  } else if (gender === 'FEMALE') {
    bmrRaw -= 161;
  } else {
    bmrRaw -= 78; // average baseline
  }
  const bmr = Math.round(bmrRaw);

  // 3. TDEE calculation with Activity Multipliers
  const activityMultipliers: Record<ActivityLevel, number> = {
    SEDENTARY: 1.2,
    LIGHTLY_ACTIVE: 1.375,
    MODERATELY_ACTIVE: 1.55,
    VERY_ACTIVE: 1.725,
    EXTREMELY_ACTIVE: 1.9,
  };
  const multiplier = activityMultipliers[activityLevel];
  if (multiplier == null) {
    throw new Error('A valid activity level is required to calculate health metrics.');
  }
  const tdee = Math.round(bmr * multiplier);

  // 4. Target Calories based on Goal
  let targetCalories = tdee;
  if (goalType === 'WEIGHT_LOSS') {
    targetCalories = Math.max(1200, tdee - 500);
  } else if (goalType === 'FAT_LOSS') {
    targetCalories = Math.max(1300, tdee - 400);
  } else if (goalType === 'WEIGHT_GAIN') {
    targetCalories = tdee + 450;
  } else if (goalType === 'MUSCLE_GAIN') {
    targetCalories = tdee + 350;
  }

  // 5. Target Protein (g) based on bodyweight and goal
  let proteinFactor = 1.6;
  if (goalType === 'MUSCLE_GAIN' || goalType === 'FAT_LOSS') {
    proteinFactor = 2.0;
  } else if (goalType === 'WEIGHT_LOSS') {
    proteinFactor = 1.8;
  } else if (goalType === 'WEIGHT_GAIN') {
    proteinFactor = 1.6;
  } else {
    proteinFactor = 1.5;
  }
  const targetProtein = Math.round(weight * proteinFactor);

  // 6. Target Fat (25-28% of total calories; 9 kcal/g)
  const fatCalories = targetCalories * 0.25;
  const targetFat = Math.round(fatCalories / 9);

  // 7. Target Carbohydrates (Remaining calories / 4 kcal/g)
  const remainingCalories = Math.max(0, targetCalories - (targetProtein * 4 + targetFat * 9));
  const targetCarbs = Math.round(remainingCalories / 4);

  // 8. Target Fiber (14g per 1000 kcal)
  const targetFiber = Math.min(45, Math.max(28, Math.round((targetCalories / 1000) * 14)));

  // 9. Initial Health Score Calculation (0-100)
  // Distance from optimal BMI (22)
  const bmiDeviation = Math.abs(bmi - 22);
  let healthScore = 95 - Math.min(30, bmiDeviation * 3.5);
  if (activityLevel === 'VERY_ACTIVE' || activityLevel === 'MODERATELY_ACTIVE') healthScore += 5;
  healthScore = Math.max(50, Math.min(99, Math.round(healthScore)));

  return {
    bmi,
    bmiCategory,
    bmr,
    tdee,
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    targetFiber,
    healthScore,
  };
}
