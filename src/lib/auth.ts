import { isAxiosError } from 'axios';
import type { AuthResponse } from '@/services/auth.service';

const INSTITUTE_EMAIL = /^[A-Z0-9._%+-]+@iimsambalpur\.ac\.in$/i;

export function validateIIMSEmail(email: string): boolean {
  return INSTITUTE_EMAIL.test(email.trim());
}

export function getAuthErrorMessage(error: unknown): string {
  if (isAxiosError<AuthResponse>(error)) {
    return error.response?.data?.error
      || error.response?.data?.message
      || 'Unable to reach the authentication service. Please try again.';
  }
  return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
}
