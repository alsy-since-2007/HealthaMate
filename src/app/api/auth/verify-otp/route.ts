import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { email, code, otp } = body;
    const verificationCode = (code || otp || '').trim();

    if (!email || !verificationCode) {
      return NextResponse.json({ success: false, error: 'Email and OTP code are required.' }, { status: 400 });
    }

    const res = await fetch(`${BACKEND_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code: verificationCode }),
    });

    let data: any = {};
    try { data = await res.json(); } catch { data = {}; }

    if (!res.ok || !data.success) {
      const message = data.error || data.message || 'Verification failed.';
      return NextResponse.json({ success: false, error: message }, { status: res.status || 400 });
    }

    const authData = data.data || {};
    const token = authData.token || authData.sessionToken || data.token || data.sessionToken;
    const user = authData.user || data.user;

    const response = NextResponse.json({
      success: true,
      message: data.message || 'Logged in successfully.',
      user,
      token,
      sessionToken: token,
      isNewUser: authData.isNewUser ?? data.isNewUser ?? false,
      hasCompletedOnboarding: authData.hasCompletedOnboarding ?? data.hasCompletedOnboarding ?? (!!user?.profile?.age),
    });

    if (token) {
      response.cookies.set({
        name: 'hm_session',
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'The secure sign-in service is temporarily unavailable.' },
      { status: 500 }
    );
  }
}
