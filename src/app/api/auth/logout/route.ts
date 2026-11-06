import { NextRequest, NextResponse } from 'next/server';
import { revokeSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const token = req.cookies.get('hm_session')?.value;
  if (token) {
    revokeSession(token);
  }

  const response = NextResponse.json({ success: true, message: 'Logged out successfully.' });
  response.cookies.delete('hm_session');
  return response;
}
