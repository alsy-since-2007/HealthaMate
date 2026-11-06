import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const logs = db.getAuditLogs();
    const users = db.getAllUsers();
    return NextResponse.json({ success: true, count: logs.length, logs, totalUsers: users.length });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
