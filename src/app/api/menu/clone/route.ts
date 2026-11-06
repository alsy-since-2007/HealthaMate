import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { fromMonth = 10, fromYear = 2026, toMonth = 11, toYear = 2026 } = body;

    const cloned = db.cloneMonth(fromMonth, fromYear, toMonth, toYear);
    return NextResponse.json({
      success: true,
      message: `Successfully cloned mess schedule from ${fromMonth}/${fromYear} to ${toMonth}/${toYear}.`,
      menu: cloned
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
