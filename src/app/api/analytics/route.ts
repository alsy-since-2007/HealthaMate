import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { computeHealthInsights } from '@/lib/insights-engine';

export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId') || 'user_alsy_iimsbp';
    const weeklyData = db.getWeeklyAnalytics(userId);
    const insights = computeHealthInsights(weeklyData);

    // Compute macro aggregates
    const avgCalories = Math.round(weeklyData.reduce((acc, d) => acc + d.calories, 0) / weeklyData.length);
    const avgProtein = Math.round(weeklyData.reduce((acc, d) => acc + d.protein, 0) / weeklyData.length);
    const avgCarbs = Math.round(weeklyData.reduce((acc, d) => acc + d.carbs, 0) / weeklyData.length);
    const avgFat = Math.round(weeklyData.reduce((acc, d) => acc + d.fat, 0) / weeklyData.length);
    const avgFiber = Math.round(weeklyData.reduce((acc, d) => acc + d.fiber, 0) / weeklyData.length);

    // Goal Adherence percentage
    const goalAdherence = Math.round(
      (weeklyData.filter(d => Math.abs(d.calories - d.targetCalories) <= 150).length / weeklyData.length) * 100
    );

    return NextResponse.json({
      success: true,
      timeframe: 'WEEKLY',
      weeklyTrends: weeklyData,
      averages: {
        calories: avgCalories,
        protein: avgProtein,
        carbs: avgCarbs,
        fat: avgFat,
        fiber: avgFiber,
        goalAdherence
      },
      insights
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
