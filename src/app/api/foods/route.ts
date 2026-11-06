import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const search = req.nextUrl.searchParams.get('search') || undefined;
    const category = req.nextUrl.searchParams.get('category') || undefined;

    const foods = db.getFoodItems(search, category);
    return NextResponse.json({ success: true, count: foods.length, foods });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const newFood = db.upsertFoodItem(body);
    return NextResponse.json({ success: true, food: newFood });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
