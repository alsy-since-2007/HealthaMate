import { NextRequest, NextResponse } from 'next/server';

const DETECTION_TIMEOUT_MS = 14_000;
const MAX_REQUEST_BYTES = 15 * 1024 * 1024;
const MAX_LOGGED_RESPONSE_CHARS = 1000;

const getErrorDetails = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const proxyFailure = (details: string, status = 502) =>
  NextResponse.json(
    { success: false, error: 'PROXY_FAILURE', details },
    { status }
  );

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type');
  const rawContentLength = request.headers.get('content-length');
  const startedAt = Date.now();
  let stage = 'request initialization';
  let backendUrl: string | undefined;

  console.log('Predict-food route entered');
  console.log('Content-Type:', contentType);
  console.log('Content-Length:', rawContentLength);

  const backendBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    const details = 'NEXT_PUBLIC_API_URL is not configured.';
    console.error('[predict-food] Backend URL missing:', details);
    return proxyFailure(details, 503);
  }
  backendUrl = `${backendBase}/detect`;
  console.log('Backend URL:', backendUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DETECTION_TIMEOUT_MS);
  const abortOnDisconnect = () => controller.abort();
  request.signal.addEventListener('abort', abortOnDisconnect, { once: true });

  try {
    stage = 'request size validation';
    const declaredContentLength = rawContentLength === null ? null : Number(rawContentLength);
    if (declaredContentLength !== null && Number.isFinite(declaredContentLength)) {
      if (declaredContentLength > MAX_REQUEST_BYTES) {
        console.warn('[predict-food] Request rejected by declared size:', {
          requestBytes: declaredContentLength,
          maxBytes: MAX_REQUEST_BYTES,
        });
        return NextResponse.json(
          { success: false, error: 'IMAGE_TOO_LARGE' },
          { status: 413 }
        );
      }
    } else if (rawContentLength !== null) {
      console.warn('[predict-food] Invalid Content-Length header:', rawContentLength);
    }

    stage = 'request body read';
    const abortPromise = new Promise<never>((_, reject) => {
      controller.signal.addEventListener(
        'abort',
        () => reject(new DOMException('Scanner request timed out.', 'AbortError')),
        { once: true }
      );
    });
    const body = await Promise.race([request.arrayBuffer(), abortPromise]);
    const requestBytes = body.byteLength;
    console.log('[predict-food] Request size:', requestBytes, 'bytes');

    if (requestBytes > MAX_REQUEST_BYTES) {
      console.warn('[predict-food] Request rejected by actual size:', {
        requestBytes,
        maxBytes: MAX_REQUEST_BYTES,
      });
      return NextResponse.json(
        { success: false, error: 'IMAGE_TOO_LARGE' },
        { status: 413 }
      );
    }

    if (contentType?.toLowerCase().includes('application/json')) {
      stage = 'JSON body validation';
      try {
        JSON.parse(new TextDecoder().decode(body));
      } catch (error) {
        const details = getErrorDetails(error);
        console.error('[predict-food] JSON parsing failed:', error);
        return proxyFailure(details, 400);
      }
    } else if (contentType?.toLowerCase().includes('multipart/form-data')) {
      stage = 'FormData validation';
      try {
        const formData = await new Response(body, {
          headers: { 'content-type': contentType },
        }).formData();
        console.log('[predict-food] FormData parsed; fields:', Array.from(formData.keys()));
      } catch (error) {
        const details = getErrorDetails(error);
        console.error('[predict-food] FormData parsing failed:', error);
        return proxyFailure(details, 400);
      }
    }

    stage = 'backend fetch';
    if (new URL(backendUrl).hostname.endsWith('.up.railway.app')) {
      console.log('Forwarding request to Railway');
    } else {
      console.log('[predict-food] Forwarding request to configured backend.');
    }
    let backendResponse: Response;
    try {
      backendResponse = await fetch(backendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': contentType || 'application/json',
          ...(request.headers.get('authorization')
            ? { Authorization: request.headers.get('authorization') as string }
            : {}),
        },
        body,
        cache: 'no-store',
        signal: controller.signal,
      });
    } catch (error) {
      console.error('[predict-food] Fetch failed:', error);
      throw error;
    }
    console.log('Railway responded');
    console.log('[predict-food] Backend status:', backendResponse.status);

    stage = 'backend response read';
    let responseBody: string;
    try {
      responseBody = await backendResponse.text();
    } catch (error) {
      console.error('[predict-food] Backend response read failed:', error);
      throw error;
    }
    console.log('[predict-food] Backend response body:', responseBody.slice(0, MAX_LOGGED_RESPONSE_CHARS), {
      truncated: responseBody.length > MAX_LOGGED_RESPONSE_CHARS,
    });

    stage = 'backend response JSON parsing';
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(responseBody);
    } catch (error) {
      const details = getErrorDetails(error);
      console.error('[predict-food] Response parsing failed:', error);
      return proxyFailure(details, 502);
    }

    console.log('[predict-food] Proxy completed:', {
      requestBytes,
      backendStatus: backendResponse.status,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(parsedBody, { status: backendResponse.status });
  } catch (error) {
    const details = getErrorDetails(error);
    console.error(`[predict-food] ${stage} failed:`, error);
    if (error instanceof Error && error.name === 'AbortError') {
      console.error(`[predict-food] Request exceeded ${DETECTION_TIMEOUT_MS}ms.`);
      return NextResponse.json(
        { success: false, error: 'SCAN_TIMEOUT' },
        { status: 504 }
      );
    }

    return proxyFailure(details);
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener('abort', abortOnDisconnect);
  }
}
