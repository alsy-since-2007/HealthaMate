import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { generatePersonalizedRecommendations } from '@/lib/personalization-engine';
import { DayOfWeek, MealType } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId') || 'user_alsy_iimsbp';
    const user = db.getUserById(userId);

    if (!user || !user.profile) {
      return NextResponse.json({ success: true, recommendations: db.getRecommendations(userId) });
    }

    // Dynamic recommendations using current profile & today's intake
    const recommendations = generatePersonalizedRecommendations({
      profile: user.profile,
      todayIntake: {
        calories: 1075,
        protein: 40.1,
        carbs: 172.0,
        fat: 24.3,
        fiber: 25.9,
        waterIntakeMl: 2250
      },
      currentDayOfWeek: 'MONDAY' as DayOfWeek,
      nextDayOfWeek: 'TUESDAY' as DayOfWeek,
      nextMealType: 'DINNER' as MealType,
      menu: db.getMonthlyMenu(10, 2026)
    });

    return NextResponse.json({
      success: true,
      count: recommendations.length,
      recommendations
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
