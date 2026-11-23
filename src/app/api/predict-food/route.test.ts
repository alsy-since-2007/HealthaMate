import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const createJsonImageRequest = (byteLength: number) => {
  const prefix = '{"imageUrl":"data:image/jpeg;base64,';
  const suffix = '"}';
  const imageDataLength = byteLength - prefix.length - suffix.length;
  if (imageDataLength < 0) throw new Error('Requested body size is smaller than the JSON envelope.');
  const body = `${prefix}${'A'.repeat(imageDataLength)}${suffix}`;
  if (Buffer.byteLength(body) !== byteLength) throw new Error('Could not construct an exact-size JSON image body.');
  return new NextRequest('http://localhost/api/predict-food', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'content-length': String(byteLength),
    },
    body,
  });
};

describe('predict-food route', () => {
  it.each([500_000, 1_000_000, 3_000_000, 5_000_000])(
    'forwards a %i-byte JSON image payload to the configured backend',
    async (byteLength) => {
      const backendUrl = 'https://healthamate-production-8440bfd7.up.railway.app';
      vi.stubEnv('NEXT_PUBLIC_API_URL', backendUrl);
      const fetchMock = vi.fn(async (url: string | URL | Request, options?: RequestInit) => {
        expect(String(url)).toBe(`${backendUrl}/detect`);
        const forwardedBody = options?.body;
        if (!(forwardedBody instanceof ArrayBuffer)) {
          throw new Error('Proxy did not forward the request body as an ArrayBuffer.');
        }
        expect(forwardedBody.byteLength).toBe(byteLength);
        return new Response('{"success":true}', { status: 200 });
      });
      vi.stubGlobal('fetch', fetchMock);

      const response = await POST(createJsonImageRequest(byteLength));

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ success: true });
      expect(fetchMock).toHaveBeenCalledOnce();
    }
  );

  it('returns a detailed proxy failure for malformed JSON', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: 'PROXY_FAILURE',
      details: expect.any(String),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a detailed proxy failure when the backend fetch fails', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')));
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ imageUrl: 'data:image/jpeg;base64,abc' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: 'PROXY_FAILURE',
      details: 'connect ECONNREFUSED',
    });
  });

  it('retries one backend network failure before returning the scan response', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('connect ECONNREFUSED'))
      .mockResolvedValueOnce(new Response('{"success":true}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ imageUrl: 'data:image/jpeg;base64,abc' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('forwards multipart uploads without converting the image to JSON', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    const fetchMock = vi.fn(async (_url: string | URL | Request, options?: RequestInit) => {
      expect(String(options?.headers && new Headers(options.headers).get('content-type')))
        .toContain('multipart/form-data; boundary=');
      expect(options?.body).toBeInstanceOf(ArrayBuffer);
      const requestBody = new Response(options?.body, {
        headers: options?.headers,
      });
      const forwardedForm = await requestBody.formData();
      expect(forwardedForm.get('mealType')).toBe('DINNER');
      expect(forwardedForm.get('requestId')).toBe('test-request-id');
      expect(forwardedForm.get('image')).toBeInstanceOf(File);
      return new Response('{"success":true}', { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const formData = new FormData();
    formData.append('image', new Blob(['compressed image bytes'], { type: 'image/jpeg' }), 'tray.jpg');
    formData.append('mealType', 'DINNER');
    formData.append('requestId', 'test-request-id');
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('returns a detailed proxy failure when the backend response is not JSON', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<html>upstream unavailable</html>', {
          status: 502,
          headers: { 'content-type': 'text/html' },
        })
      )
    );
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ imageUrl: 'data:image/jpeg;base64,abc' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: 'PROXY_FAILURE',
      details: expect.any(String),
    });
  });

  it('logs malformed multipart data and returns a detailed proxy failure', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=missing-boundary' },
      body: 'not a multipart body',
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: 'PROXY_FAILURE',
      details: expect.any(String),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns structured JSON when the backend exceeds the request deadline', async () => {
    vi.useFakeTimers();
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, options: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          options.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('Aborted', 'AbortError')),
            { once: true }
          );
        })
      )
    );
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ imageUrl: 'data:image/jpeg;base64,abc' }),
    });

    const responsePromise = POST(request);
    await vi.advanceTimersByTimeAsync(14_000);
    const response = await responsePromise;

    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: 'SCAN_TIMEOUT',
    });
  });

  it('returns structured JSON when the upload body stalls', async () => {
    vi.useFakeTimers();
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: new ReadableStream<Uint8Array>({ start() {} }),
      duplex: 'half',
    });

    const responsePromise = POST(request);
    await vi.advanceTimersByTimeAsync(14_000);
    const response = await responsePromise;

    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: 'SCAN_TIMEOUT',
    });
  });

  it('rejects uploads larger than the proxy limit with JSON', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://backend.test');
    const request = new NextRequest('http://localhost/api/predict-food', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': String(16 * 1024 * 1024),
      },
      body: '{}',
    });

    const response = await POST(request);

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: 'IMAGE_TOO_LARGE',
    });
  });
});
