import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
  const consent = db.getConsent(ip);
  return NextResponse.json({ success: true, consent: consent || null });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    db.saveConsent(ip, {
      essential: true,
      analytics: !!body.analytics,
      personalization: !!body.personalization,
      updatedAt: new Date().toISOString()
    });
    return NextResponse.json({ success: true, message: 'Consent preferences saved.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
