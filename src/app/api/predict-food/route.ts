import { NextRequest, NextResponse } from 'next/server';

const DETECTION_TIMEOUT_MS = 14_000;
const MAX_REQUEST_BYTES = 15 * 1024 * 1024;
const MAX_LOGGED_RESPONSE_CHARS = 1000;

const getErrorDetails = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const getBackendFailureDetails = (body: unknown): string => {
  if (typeof body !== 'object' || body === null) return 'Backend returned HTTP 502.';
  if ('message' in body && typeof body.message === 'string') return body.message;
  if ('error' in body && typeof body.error === 'string') return body.error;
  return 'Backend returned HTTP 502.';
};

const proxyFailure = (details: string, status = 503) =>
  NextResponse.json(
    { success: false, error: 'PROXY_FAILURE', details },
    { status }
  );

class ImageTooLargeError extends Error {}

const readLimitedBody = async (
  request: NextRequest,
  signal: AbortSignal,
  abortPromise: Promise<never>
): Promise<ArrayBuffer> => {
  if (!request.body) return new ArrayBuffer(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), abortPromise]);
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        void reader.cancel().catch((error: unknown) => {
          console.warn('[predict-food] Request body cancellation failed:', error);
        });
        throw new ImageTooLargeError('Image request exceeds the configured limit.');
      }
      chunks.push(value);
    }

    const body = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return body.buffer;
  } catch (error) {
    if (signal.aborted) {
      void reader.cancel().catch(() => undefined);
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
};

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type');
  const rawContentLength = request.headers.get('content-length');
  const startedAt = Date.now();
  let stage = 'request initialization';
  let backendUrl: string | undefined;

  console.log('predict-food route entered');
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
  let requestId = crypto.randomUUID();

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
    const body = await readLimitedBody(request, controller.signal, abortPromise);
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
        const parsedRequest = JSON.parse(new TextDecoder().decode(body));
        if (typeof parsedRequest === 'object' && parsedRequest !== null &&
          typeof parsedRequest.requestId === 'string') {
          requestId = parsedRequest.requestId;
        }
      } catch (error) {
        const details = getErrorDetails(error);
        console.error('[predict-food] JSON parsing failed:', error);
        return proxyFailure(details, 400);
      }
    } else if (contentType?.toLowerCase().includes('multipart/form-data')) {
      stage = 'FormData validation';
      try {
        const formData = await new Response(body.slice(0), {
          headers: { 'content-type': contentType },
        }).formData();
        console.log('[predict-food] FormData parsed; fields:', Array.from(formData.keys()));
        const formRequestId = formData.get('requestId');
        if (typeof formRequestId === 'string') requestId = formRequestId;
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
    let backendResponse: Response | undefined;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        backendResponse = await fetch(backendUrl, {
          method: 'POST',
          headers: {
            'Content-Type': contentType || 'application/json',
            'X-Request-ID': requestId,
            ...(request.headers.get('authorization')
              ? { Authorization: request.headers.get('authorization') as string }
              : {}),
          },
          body: body.slice(0),
          cache: 'no-store',
          signal: controller.signal,
        });
        break;
      } catch (error) {
        console.error('[predict-food] Backend fetch failed:', {
          backendUrl,
          requestId,
          attempt: attempt + 1,
          durationMs: Date.now() - startedAt,
          error,
        });
        if (attempt === 0 && !controller.signal.aborted) {
          console.warn('[predict-food] Retrying backend request once.');
          continue;
        }
        throw error;
      }
    }
    if (!backendResponse) throw new Error('Backend request did not return a response.');
    console.log('Railway responded');
    console.log('[predict-food] Backend status code:', backendResponse.status);

    stage = 'backend response read';
    let responseBody: string;
    try {
      responseBody = await backendResponse.text();
    } catch (error) {
      console.error('[predict-food] Backend response read failed:', error);
      throw error;
    }
    console.log('[predict-food] Backend response text:', responseBody.slice(0, MAX_LOGGED_RESPONSE_CHARS), {
      truncated: responseBody.length > MAX_LOGGED_RESPONSE_CHARS,
    });

    stage = 'backend response JSON parsing';
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(responseBody);
    } catch (error) {
      const details = getErrorDetails(error);
      console.error('[predict-food] Response parsing failed:', error);
      return proxyFailure(details, 503);
    }

    console.log('[predict-food] Proxy completed:', {
      requestBytes,
      requestId,
      backendStatus: backendResponse.status,
      durationMs: Date.now() - startedAt,
    });
    if (backendResponse.status === 502) {
      return proxyFailure(getBackendFailureDetails(parsedBody), 503);
    }
    return NextResponse.json(parsedBody, { status: backendResponse.status });
  } catch (error) {
    const details = getErrorDetails(error);
    console.error(`[predict-food] ${stage} failed:`, {
      backendUrl,
      requestId,
      durationMs: Date.now() - startedAt,
      error,
    });
    if (error instanceof ImageTooLargeError) {
      return NextResponse.json(
        { success: false, error: 'IMAGE_TOO_LARGE' },
        { status: 413 }
      );
    }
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
