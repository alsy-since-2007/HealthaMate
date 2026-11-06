import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const users = db.getAllUsers();
    const students = users.filter(u => u.role === 'STUDENT');

    // Aggregate stats
    const activeToday = Math.max(1, Math.round(students.length * 0.85));
    const avgCalories = 2190;
    const avgProtein = 136;

    const mostConsumedFoods = [
      { name: 'Jeera Rice', count: 480, category: 'Rice', avgPortion: '175g' },
      { name: 'Arhar Dal', count: 465, category: 'Dal', avgPortion: '150g' },
      { name: 'Tawa Roti', count: 890, category: 'Bread', avgPortion: '2.5 pcs' },
      { name: 'Paneer Lababdar', count: 320, category: 'Paneer', avgPortion: '160g' },
      { name: 'Jeera Chaach', count: 310, category: 'Dairy', avgPortion: '190ml' }
    ];

    const dietDistribution = {
      vegetarian: 68,
      eggetarian: 18,
      nonVegetarian: 14
    };

    return NextResponse.json({
      success: true,
      stats: {
        totalStudents: 340,
        activeToday,
        avgCalories,
        avgProtein,
        dietDistribution,
        mostConsumedFoods
      }
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
