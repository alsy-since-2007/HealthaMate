export const ALLOWED_DOMAIN = 'iimsambalpur.ac.in';

export function validateIIMSEmail(email: string): { valid: boolean; reason?: string } {
  if (!email || typeof email !== 'string') {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const domainPattern = new RegExp(`^[a-zA-Z0-9._%+-]+@${ALLOWED_DOMAIN.replace('.', '\\.')}$`);

  if (!domainPattern.test(cleanEmail)) {
    return {
      valid: false,
      reason: `Access restricted. Please sign in with your official IIM Sambalpur email (@${ALLOWED_DOMAIN}).`
    };
  }

  return { valid: true };
}

export function getBackendBaseUrl(): string {
  const configuredBase = (process.env.NEXT_PUBLIC_BACKEND_URL || '').trim();
  const cleanBase = configuredBase.replace(/\/+$/, '');

  if (!cleanBase) {
    return '';
  }

  return /^https?:\/\//i.test(cleanBase) ? cleanBase : `https://${cleanBase}`;
}

export function getGoogleAuthUrl(): string {
  const backendBase = getBackendBaseUrl();
  if (!backendBase) {
    throw new Error('Backend URL not configured');
  }

  return `${backendBase}/auth/google/login`;
}
