import { NextRequest, NextResponse } from 'next/server';

async function proxyPortionSettings(request: NextRequest, method: 'GET' | 'PUT') {
  const backendBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return NextResponse.json(
      { success: false, error: 'Backend URL not configured' },
      { status: 503 }
    );
  }

  try {
    const authorization = request.headers.get('authorization');
    const response = await fetch(`${backendBase}/detect/portion-settings`, {
      method,
      headers: {
        ...(authorization ? { Authorization: authorization } : {}),
        ...(method === 'PUT' ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(method === 'PUT' ? { body: await request.text() } : {}),
      cache: 'no-store',
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' },
    });
  } catch (error) {
    console.error('[portion-settings] Backend request failed:', error);
    return NextResponse.json(
      { success: false, error: 'Portion settings service unavailable' },
      { status: 503 }
    );
  }
}

export async function GET(request: NextRequest) {
  return proxyPortionSettings(request, 'GET');
}

export async function PUT(request: NextRequest) {
  return proxyPortionSettings(request, 'PUT');
}
