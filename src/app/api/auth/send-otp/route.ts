import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: 'Google Sign-In is the only supported authentication flow. OTP sign-in has been removed.'
    },
    { status: 410 }
  );
}

