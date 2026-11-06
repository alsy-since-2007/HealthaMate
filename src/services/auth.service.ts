import { api } from './api';
import { User } from '@/lib/types';
import { getGoogleAuthUrl } from '@/lib/auth';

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
    const authUrl = getGoogleAuthUrl();
    window.location.assign(authUrl);
  }

  public static async getCurrentUser(): Promise<AuthResponse> {
    const res = await api.get<AuthResponse>('/auth/me');
    return res.data;
  }
}

export default AuthService;
