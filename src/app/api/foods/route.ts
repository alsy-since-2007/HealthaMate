import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return NextResponse.json({ success: false, error: 'Backend URL not configured' }, { status: 503 });
  }

  const query = request.nextUrl.searchParams.toString();
  try {
    const response = await fetch(`${backendBase}/nutrition/foods${query ? `?${query}` : ''}`, {
      cache: 'no-store',
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' },
    });
  } catch (error) {
    console.error('[foods] Food catalog backend request failed:', error);
    return NextResponse.json({ success: false, error: 'Food catalog unavailable' }, { status: 503 });
  }
}

export async function POST() {
  return NextResponse.json(
    { success: false, error: 'Food catalog entries are managed by the backend.' },
    { status: 405 }
  );
}
