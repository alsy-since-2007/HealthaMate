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
    user?: User;
  };
}

export class AuthService {
  public static async register(input: {
    name: string;
    rollNumber: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/register', input);
    return response.data;
  }

  public static async login(input: { email: string; password: string }): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', input);
    return response.data;
  }

  public static async getCurrentUser(): Promise<AuthResponse> {
    const res = await api.get<AuthResponse>('/auth/me');
    return res.data;
  }

  public static async logout(): Promise<void> {
    await api.post('/auth/logout');
  }
}

export default AuthService;
