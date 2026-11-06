import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId') || 'user_alsy_iimsbp';
    const meals = db.getUserMeals(userId);
    return NextResponse.json({ success: true, count: meals.length, meals });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      userId = 'user_alsy_iimsbp',
      mealType,
      imageUrl,
      foods,
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      totalFiber,
      aiConfidence = 0.95
    } = body;

    if (!mealType || !foods || !Array.isArray(foods)) {
      return NextResponse.json({ success: false, error: 'mealType and foods array are required.' }, { status: 400 });
    }

    const savedMeal = db.logMeal(userId, {
      userId,
      mealType,
      imageUrl: imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
      totalCalories: totalCalories || 0,
      totalProtein: totalProtein || 0,
      totalCarbs: totalCarbs || 0,
      totalFat: totalFat || 0,
      totalFiber: totalFiber || 0,
      aiConfidence,
      trayType: 'IIM_SAMBALPUR_STANDARD_5_SLOT',
      foods
    });

    return NextResponse.json({
      success: true,
      message: `${mealType} tray logged successfully.`,
      meal: savedMeal
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
