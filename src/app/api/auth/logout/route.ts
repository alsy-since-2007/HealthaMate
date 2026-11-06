import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const token = req.cookies.get('hm_session')?.value;
  const response = NextResponse.json({ success: true, message: 'Logged out successfully.' });

  response.cookies.delete('hm_session');
  response.cookies.delete('token');
  response.cookies.delete('healthmate_token');

  if (token) {
    // Google OAuth sessions are handled server-side and in client local storage.
    // No application session revocation helper is required here.
  }

  return response;
}
