import { api } from './api';
import { User } from '@/lib/types';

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
    sessionToken?: string;
    user?: User;
    email?: string;
    isNewUser?: boolean;
    hasCompletedOnboarding?: boolean;
    expiresInSeconds?: number;
  };
}

export class AuthService {
  public static redirectToGoogleLogin(): void {
    const backendBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');
    window.location.href = `${backendBase}/auth/google/login`;
  }

  public static async getCurrentUser(): Promise<AuthResponse> {
    const res = await api.get<AuthResponse>('/auth/me');
    return res.data;
  }
}

export default AuthService;
