import { isAxiosError } from 'axios';
import { api, API_BASE_URL } from './api';
import type { User } from '@/lib/types';

export interface AuthResponse {
  success: boolean;
  message?: string;
  error?: string;
  token?: string;
  sessionToken?: string;
  user?: User;
  isNewUser?: boolean;
  hasCompletedOnboarding?: boolean;
  data?: {
    token?: string;
    user?: User;
  };
}

async function authRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  payload?: unknown
): Promise<T> {
  console.info('[AuthService] API request:', {
    apiUrl: API_BASE_URL || null,
    endpoint: path,
  });
  if (!API_BASE_URL) {
    const error = new Error('Backend URL is not configured');
    console.error('[AuthService] Authentication request failed:', {
      endpoint: path,
      errorMessage: error.message,
    });
    throw error;
  }

  try {
    const response = method === 'GET'
      ? await api.get<T>(path)
      : await api.post<T>(path, payload);
    console.info('[AuthService] Backend response:', {
      apiUrl: API_BASE_URL,
      endpoint: path,
      status: response.status,
      response: redactPasswordFields(response.data),
    });
    return response.data;
  } catch (error: unknown) {
    const responseStatus = isAxiosError(error) ? error.response?.status : undefined;
    const responseData = isAxiosError(error) ? error.response?.data : undefined;
    const responseMessage = isAxiosError<AuthResponse>(error)
      ? error.response?.data?.error || error.response?.data?.message || error.message
      : error instanceof Error ? error.message : 'Unknown authentication error';
    console.error('[AuthService] Authentication request failed:', {
      apiUrl: API_BASE_URL,
      endpoint: path,
      responseStatus,
      backendResponse: redactPasswordFields(responseData),
      errorMessage: responseMessage,
    });
    throw error;
  }
}

function redactPasswordFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactPasswordFields);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, fieldValue]) => [
        key,
        /password/i.test(key) ? '[REDACTED]' : redactPasswordFields(fieldValue),
      ])
    );
  }
  return value;
}

export class AuthService {
  public static async register(input: {
    name: string;
    rollNumber: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    return authRequest<AuthResponse>('POST', '/auth/register', input);
  }

  public static async login(input: { email: string; password: string }): Promise<AuthResponse> {
    return authRequest<AuthResponse>('POST', '/auth/login', input);
  }

  public static async getCurrentUser(): Promise<AuthResponse> {
    return authRequest<AuthResponse>('GET', '/auth/me');
  }

  public static async logout(): Promise<void> {
    await authRequest<unknown>('POST', '/auth/logout');
  }
}

export default AuthService;
