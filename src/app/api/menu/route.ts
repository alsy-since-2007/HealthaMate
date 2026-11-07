import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return NextResponse.json(
      { success: false, error: 'Backend URL not configured' },
      { status: 503 }
    );
  }

  try {
    const authorization = request.headers.get('authorization');
    const backendResponse = await fetch(`${backendBase}/menu`, {
      headers: authorization ? { Authorization: authorization } : {},
      cache: 'no-store',
    });
    const responseBody = await backendResponse.text();
    return new NextResponse(responseBody, {
      status: backendResponse.status,
      headers: {
        'Content-Type': backendResponse.headers.get('content-type') || 'application/json',
      },
    });
  } catch (error) {
    console.error('[menu] Backend request failed:', error);
    return NextResponse.json(
      { success: false, error: 'Menu service unavailable' },
      { status: 503 }
    );
  }
}

export async function PUT() {
  return NextResponse.json(
    { success: false, error: 'Use an updated menu upload to replace the schedule.' },
    { status: 405 }
  );
}
