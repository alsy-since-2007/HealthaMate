import { api } from './api';
import { User } from '@/lib/types';

export interface SendOtpPayload {
  email: string;
  name?: string;
  rollNumber?: string;
  diet?: string;
  purpose?: string;
}

export interface VerifyOtpPayload {
  email: string;
  code: string;
}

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
  /**
   * Request an OTP for official institutional email verification.
   * Can call via Next.js proxy (/api/auth/send-otp) or directly to Flask backend (/auth/send-otp).
   */
  public static async sendOtp(payload: SendOtpPayload): Promise<AuthResponse> {
    const res = await api.post<AuthResponse>('/auth/send-otp', payload);
    return res.data;
  }

  /**
   * Verify 6-digit OTP code against persistent backend database.
   */
  public static async verifyOtp(payload: VerifyOtpPayload): Promise<AuthResponse> {
    const res = await api.post<AuthResponse>('/auth/verify-otp', payload);
    return res.data;
  }

  /**
   * Authenticate with email and password.
   */
  public static async login(payload: { email: string; password?: string }): Promise<AuthResponse> {
    const res = await api.post<AuthResponse>('/auth/login', payload);
    return res.data;
  }

  /**
   * Direct registration with full profile payload.
   */
  public static async signup(payload: Record<string, any>): Promise<AuthResponse> {
    const res = await api.post<AuthResponse>('/auth/signup', payload);
    return res.data;
  }

  /**
   * Retrieve active authenticated user session.
   */
  public static async getCurrentUser(): Promise<AuthResponse> {
    const res = await api.get<AuthResponse>('/auth/me');
    return res.data;
  }
}

export default AuthService;
