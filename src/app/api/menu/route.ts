import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { DayOfWeek, MealType } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const month = parseInt(req.nextUrl.searchParams.get('month') || '10');
    const year = parseInt(req.nextUrl.searchParams.get('year') || '2026');

    const menu = db.getMonthlyMenu(month, year);
    return NextResponse.json({ success: true, menu });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { month = 10, year = 2026, dayOfWeek, mealType, foodItemIds } = body;

    if (!dayOfWeek || !mealType || !Array.isArray(foodItemIds)) {
      return NextResponse.json(
        { success: false, error: 'dayOfWeek, mealType, and foodItemIds array are required.' },
        { status: 400 }
      );
    }

    const updatedMenu = db.updateMealInMenu(
      month,
      year,
      dayOfWeek as DayOfWeek,
      mealType as MealType,
      foodItemIds
    );

    return NextResponse.json({
      success: true,
      message: `Updated ${dayOfWeek} ${mealType} menu.`,
      menu: updatedMenu
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
