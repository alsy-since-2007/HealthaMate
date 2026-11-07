import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const users = db.getAllUsers();
    const students = users.filter(u => u.role === 'STUDENT');

    // Aggregate stats
    return NextResponse.json({
      success: true,
      stats: {
        totalStudents: students.length,
        activeToday: 0,
        avgCalories: null,
        avgProtein: null,
        dietDistribution: null,
        mostConsumedFoods: []
      }
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
