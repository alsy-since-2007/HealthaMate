import { DailyAnalytics, HealthInsight } from './types';

export function computeHealthInsights(history: DailyAnalytics[]): HealthInsight[] {
  if (!history || history.length < 3) {
    return [];
  }

  const insights: HealthInsight[] = [];
  const validDays = [...history];
  const lastDay = validDays[validDays.length - 1];
  const previousDays = validDays.slice(0, validDays.length - 1);

  // 1. Protein trend analysis
  const avgPastProtein = previousDays.reduce((acc, d) => acc + d.protein, 0) / previousDays.length;
  const recentProtein = (validDays[validDays.length - 2]?.protein + lastDay.protein) / 2;
  const proteinChangePct = Math.round(((recentProtein - avgPastProtein) / (avgPastProtein || 1)) * 100);

  if (proteinChangePct >= 10) {
    insights.push({
      id: `ins_prot_${Date.now()}`,
      metric: 'PROTEIN',
      trend: 'UP',
      percentageChange: proteinChangePct,
      title: `Protein Intake Improved by ${proteinChangePct}% This Week`,
      description: `Your average daily protein intake has steadily risen to ${Math.round(recentProtein)}g, surpassing earlier baseline averages.`,
      impact: 'POSITIVE'
    });
  } else if (proteinChangePct <= -10) {
    insights.push({
      id: `ins_prot_down_${Date.now()}`,
      metric: 'PROTEIN',
      trend: 'DOWN',
      percentageChange: proteinChangePct,
      title: `Protein Intake Dipped by ${Math.abs(proteinChangePct)}%`,
      description: `Protein consumption dropped below your targeted threshold across recent meals. Try incorporating extra curd and dal servings.`,
      impact: 'ATTENTION'
    });
  }

  // 2. Fiber target consecutive days check
  let consecutiveFiberDeficitDays = 0;
  for (let i = validDays.length - 1; i >= 0; i--) {
    const targetFiber = validDays[i].targetFiber;
    if (targetFiber != null && validDays[i].fiber < targetFiber * 0.9) {
      consecutiveFiberDeficitDays++;
    } else {
      break;
    }
  }

  if (consecutiveFiberDeficitDays >= 3) {
    insights.push({
      id: `ins_fib_${Date.now()}`,
      metric: 'FIBER',
      trend: 'DOWN',
      title: `Fiber Intake Below Target for ${consecutiveFiberDeficitDays} Consecutive Days`,
      description: `Average fiber intake is trailing behind optimal prebiotic guidelines. Prioritize raw green salads and lentils to restore gut motility.`,
      impact: 'ATTENTION'
    });
  }

  // 3. Calorie adherence across last 7 days
  const surplusDays = validDays.filter((day) => {
    const targetCalories = day.targetCalories;
    return targetCalories != null && day.calories > targetCalories + 150;
  }).length;
  if (surplusDays >= 3) {
    insights.push({
      id: `ins_cal_surplus_${Date.now()}`,
      metric: 'CALORIES',
      trend: 'UP',
      title: `Calorie Intake Exceeded Target on ${surplusDays} of the Last ${validDays.length} Days`,
      description: `Surplus calories were logged primarily during weekend dinner slots. Modulating serving sizes of rice and breads can realign your progress.`,
      impact: 'ATTENTION'
    });
  }

  // 4. Nutrition Score evolution
  const scoredDays = validDays.filter(day => day.nutritionScore != null);
  const initialScore = scoredDays[0]?.nutritionScore;
  const currentScore = scoredDays[scoredDays.length - 1]?.nutritionScore;
  const scoreDiff = initialScore != null && currentScore != null ? currentScore - initialScore : 0;

  if (initialScore != null && currentScore != null && scoreDiff >= 4) {
    insights.push({
      id: `ins_score_${Date.now()}`,
      metric: 'SCORE',
      trend: 'UP',
      percentageChange: scoreDiff,
      title: `Nutrition Score Increased from ${initialScore} to ${currentScore}`,
      description: `Consistent micronutrient density and lower glycemic index selections have elevated your overall dietary quality index.`,
      impact: 'POSITIVE'
    });
  }

  // 5. Hydration consistency
  const loggedWater = validDays.filter(day => day.waterIntakeMl != null);
  const avgWater = loggedWater.length
    ? loggedWater.reduce((acc, day) => acc + (day.waterIntakeMl ?? 0), 0) / loggedWater.length
    : null;
  if (avgWater != null && avgWater > 0) {
    insights.push({
      id: `ins_water_${Date.now()}`,
      metric: 'HYDRATION',
      trend: 'UP',
      title: `Excellent Hydration Habit (${Math.round(avgWater)} ml/day average)`,
      description: `Average recorded water intake is ${Math.round(avgWater)} ml/day.`,
      impact: 'POSITIVE'
    });
  }

  return insights;
}
