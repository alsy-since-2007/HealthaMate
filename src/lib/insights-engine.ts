import { DailyAnalytics, HealthInsight } from './types';

export function computeHealthInsights(history: DailyAnalytics[]): HealthInsight[] {
  if (!history || history.length < 3) {
    return [
      {
        id: 'ins_default_1',
        metric: 'SCORE',
        trend: 'STABLE',
        percentageChange: 0,
        title: 'Calibrating Health Baseline',
        description: 'Log 3 consecutive days of mess trays to unlock multi-day predictive trends and personalized micro-nutrient insights.',
        impact: 'POSITIVE'
      }
    ];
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
    if (validDays[i].fiber < validDays[i].targetFiber * 0.9) {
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
  const surplusDays = validDays.filter(d => d.calories > d.targetCalories + 150).length;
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
  const initialScore = validDays[0].nutritionScore;
  const currentScore = lastDay.nutritionScore;
  const scoreDiff = currentScore - initialScore;

  if (scoreDiff >= 4) {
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
  const avgWater = validDays.reduce((acc, d) => acc + d.waterIntakeMl, 0) / validDays.length;
  if (avgWater >= 3000) {
    insights.push({
      id: `ins_water_${Date.now()}`,
      metric: 'HYDRATION',
      trend: 'UP',
      title: `Excellent Hydration Habit (${Math.round(avgWater)} ml/day average)`,
      description: 'You are consistently hitting optimal metabolic hydration thresholds across academic and sports hours.',
      impact: 'POSITIVE'
    });
  }

  return insights;
}
