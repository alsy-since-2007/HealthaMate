import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId') || 'user_alsy_iimsbp';
    const user = db.getUserById(userId);

    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, profile: user.profile });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId = 'user_alsy_iimsbp', ...profileData } = body;

    const updatedProfile = db.updateProfile(userId, profileData);
    return NextResponse.json({
      success: true,
      message: 'Profile and Health Engine metrics updated successfully.',
      profile: updatedProfile
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
