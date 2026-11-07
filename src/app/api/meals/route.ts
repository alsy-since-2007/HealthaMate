import { NextRequest, NextResponse } from 'next/server';

const backendUrl = () => process.env.NEXT_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, '');

function unavailable() {
  return NextResponse.json({ success: false, error: 'Backend URL not configured' }, { status: 503 });
}

function unauthorized() {
  return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
}

export async function GET(request: NextRequest) {
  const backendBase = backendUrl();
  const authorization = request.headers.get('authorization');
  if (!backendBase) return unavailable();
  if (!authorization) return unauthorized();

  try {
    const response = await fetch(`${backendBase}/history${request.nextUrl.search}`, {
      headers: { Authorization: authorization },
      cache: 'no-store',
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' },
    });
  } catch (error) {
    console.error('[meals] History backend request failed:', error);
    return NextResponse.json({ success: false, error: 'Meal history service unavailable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const backendBase = backendUrl();
  const authorization = request.headers.get('authorization');
  if (!backendBase) return unavailable();
  if (!authorization) return unauthorized();

  try {
    const body = await request.json();
    if (
      typeof body.mealType !== 'string' ||
      !Array.isArray(body.foods) ||
      body.foods.length === 0 ||
      body.foods.some(
        (food: { foodName?: unknown; servingWeight?: unknown }) =>
          typeof food.foodName !== 'string' ||
          !food.foodName.trim() ||
          typeof food.servingWeight !== 'number' ||
          !Number.isFinite(food.servingWeight) ||
          food.servingWeight <= 0
      )
    ) {
      return NextResponse.json(
        { success: false, error: 'Meal type and measured food portions are required.' },
        { status: 400 }
      );
    }

    const response = await fetch(`${backendBase}/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authorization },
      body: JSON.stringify({
        mealType: body.mealType,
        imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : null,
        aiConfidence:
          typeof body.aiConfidence === 'number' && Number.isFinite(body.aiConfidence)
            ? Math.min(1, Math.max(0, body.aiConfidence))
            : null,
        notes: 'Confirmed food detection',
        items: body.foods.map((food: { foodName: string; servingWeight: number }) => ({
          foodName: food.foodName.trim(),
          quantity: food.servingWeight,
        })),
      }),
      cache: 'no-store',
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' },
    });
  } catch (error) {
    console.error('[meals] Meal save backend request failed:', error);
    return NextResponse.json({ success: false, error: 'Meal could not be saved' }, { status: 503 });
  }
}
