import { NextRequest, NextResponse } from 'next/server';

interface RouteContext {
  params: Promise<{ itemId: string }>;
}

async function forwardMenuItemRequest(
  request: NextRequest,
  context: RouteContext,
  method: 'PATCH' | 'DELETE'
) {
  const backendBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return NextResponse.json(
      { success: false, error: 'Backend URL not configured' },
      { status: 503 }
    );
  }

  const { itemId } = await context.params;
  try {
    const authorization = request.headers.get('authorization');
    const backendResponse = await fetch(
      `${backendBase}/menu/items/${encodeURIComponent(itemId)}`,
      {
        method,
        headers: {
          ...(request.headers.get('content-type')
            ? { 'Content-Type': request.headers.get('content-type')! }
            : {}),
          ...(authorization ? { Authorization: authorization } : {}),
        },
        ...(method === 'PATCH' ? { body: await request.arrayBuffer() } : {}),
        cache: 'no-store',
      }
    );
    const responseBody = await backendResponse.text();
    return new NextResponse(responseBody, {
      status: backendResponse.status,
      headers: {
        'Content-Type': backendResponse.headers.get('content-type') || 'application/json',
      },
    });
  } catch (error) {
    console.error(`[menu-item-${method.toLowerCase()}] Backend request failed:`, error);
    return NextResponse.json(
      { success: false, error: 'Menu item service unavailable' },
      { status: 503 }
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return forwardMenuItemRequest(request, context, 'PATCH');
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return forwardMenuItemRequest(request, context, 'DELETE');
}
