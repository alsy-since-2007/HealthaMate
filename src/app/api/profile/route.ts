import { NextRequest, NextResponse } from 'next/server';

const backendUrl = () => process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

async function proxyProfile(request: NextRequest, method: 'GET' | 'POST') {
  const backendBase = backendUrl();
  const authorization = request.headers.get('authorization');
  if (!backendBase) {
    return NextResponse.json({ success: false, error: 'Backend URL not configured' }, { status: 503 });
  }
  if (!authorization) {
    return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
  }

  try {
    const response = await fetch(`${backendBase}/profile`, {
      method,
      headers: {
        Authorization: authorization,
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(method === 'POST' ? { body: await request.text() } : {}),
      cache: 'no-store',
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' },
    });
  } catch (error) {
    console.error('[profile] Profile backend request failed:', error);
    return NextResponse.json({ success: false, error: 'Profile service unavailable' }, { status: 503 });
  }
}

export async function GET(request: NextRequest) {
  return proxyProfile(request, 'GET');
}

export async function PUT(request: NextRequest) {
  return proxyProfile(request, 'POST');
}

export async function POST(request: NextRequest) {
  return proxyProfile(request, 'POST');
}
