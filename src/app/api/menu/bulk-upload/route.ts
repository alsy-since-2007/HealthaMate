import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const backendBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return NextResponse.json(
      { success: false, error: 'Backend URL not configured' },
      { status: 503 }
    );
  }

  try {
    const authorization = request.headers.get('authorization');
    const backendPath = request.nextUrl.searchParams.get('preview') === 'true'
      ? '/menu/preview'
      : '/menu/upload';
    const backendResponse = await fetch(`${backendBase}${backendPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': request.headers.get('content-type') || 'application/json',
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: await request.arrayBuffer(),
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
    console.error('[menu-upload] Backend request failed:', error);
    return NextResponse.json(
      { success: false, error: 'Menu upload service unavailable' },
      { status: 503 }
    );
  }
}
