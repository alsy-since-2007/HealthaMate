import { NextRequest, NextResponse } from 'next/server';

export async function POST(_req: NextRequest) {
  return NextResponse.json(
    {
      success: false,
      error: 'Demo login is disabled in production. Please sign in with your institutional account.',
    },
    { status: 410 }
  );
}
