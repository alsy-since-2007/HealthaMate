import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { email, name, rollNumber, diet, purpose } = body;

    if (!email) {
      return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
    }

    if (!BACKEND_URL) {
      return NextResponse.json(
        { success: false, error: 'Backend URL is not configured. Set BACKEND_URL in the deployment environment.' },
        { status: 500 }
      );
    }

    const targetUrl = `${BACKEND_URL}/auth/send-otp`;
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name, rollNumber, diet, purpose }),
    });

    let data: any = {};
    try { data = await res.json(); } catch { data = {}; }

    if (!res.ok || !data.success) {
      const message = data.error || data.message || 'Failed to dispatch verification code.';
      return NextResponse.json({ success: false, error: message }, { status: res.status || 400 });
    }

    return NextResponse.json({
      success: true,
      message: data.message || `Verification code sent to ${email}.`,
      data: data.data || data,
      cooldownSeconds: data.data?.cooldownSeconds ?? data.cooldownSeconds ?? 60,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to connect to server. Please try again.' },
      { status: 500 }
    );
  }
}
