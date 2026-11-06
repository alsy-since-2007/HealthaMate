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

export function getGoogleAuthUrl(baseUrl: string): string {
  const backendBase = (baseUrl || 'http://localhost:5000').replace(/\/$/, '');
  return `${backendBase}/auth/google/login`;
}
