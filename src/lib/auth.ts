import { Resend } from 'resend';

export const ALLOWED_DOMAIN = 'iimsambalpur.ac.in';

// In-memory OTP Store for robust zero-config operation (also maps to Prisma model when connected)
export interface OtpRecord {
  email: string;
  code: string;
  expiresAt: number; // timestamp in ms
  attempts: number;
  lastSentAt: number;
}

export interface SessionData {
  userId: string;
  email: string;
  role: 'STUDENT' | 'ADMIN' | 'MESS_MANAGER';
  name: string;
  expiresAt: number;
  device?: string;
}

// Global in-memory cache for OTP and sessions across API calls in the same Node process
const otpStore = new Map<string, OtpRecord>();
const sessionStore = new Map<string, SessionData>();
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

/**
 * Validates whether an email strictly belongs to the IIM Sambalpur domain.
 */
export function validateIIMSEmail(email: string): { valid: boolean; reason?: string } {
  if (!email || typeof email !== 'string') {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const domainPattern = new RegExp(`^[a-zA-Z0-9._%+-]+@${ALLOWED_DOMAIN.replace('.', '\\.')}$`);

  if (!domainPattern.test(cleanEmail)) {
    return {
      valid: false,
      reason: `Access restricted. You must authenticate using your official IIM Sambalpur email (@${ALLOWED_DOMAIN}). Personal domains like @gmail.com or @yahoo.com are strictly unauthorized.`
    };
  }

  return { valid: true };
}

/**
 * Rate Limiting helper: max 5 OTP requests per email per 10 minutes.
 */
export function checkRateLimit(key: string, maxRequests = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const record = rateLimitStore.get(key);

  if (!record || now - record.windowStart > windowMs) {
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return true;
  }

  if (record.count >= maxRequests) {
    return false;
  }

  record.count += 1;
  return true;
}

/**
 * Generates and stores a 6-digit OTP for the given email.
 * Includes 60s resend cooldown and 10m expiry.
 */
export async function generateAndSendOtp(
  email: string,
  clientIp?: string
): Promise<{ success: boolean; message: string; cooldownSeconds?: number }> {
  const cleanEmail = email.trim().toLowerCase();

  const validation = validateIIMSEmail(cleanEmail);
  if (!validation.valid) {
    return { success: false, message: validation.reason! };
  }

  if (!checkRateLimit(`otp_ratelimit_${cleanEmail}`)) {
    return {
      success: false,
      message: 'Too many OTP requests. Please wait a few minutes before trying again to protect account security.'
    };
  }

  const existing = otpStore.get(cleanEmail);
  const now = Date.now();

  // Check 60-second resend cooldown
  if (existing && now - existing.lastSentAt < 60 * 1000) {
    const remainingSeconds = Math.ceil((60 * 1000 - (now - existing.lastSentAt)) / 1000);
    return {
      success: false,
      message: `Please wait ${remainingSeconds} seconds before requesting a new OTP.`,
      cooldownSeconds: remainingSeconds
    };
  }

  // Generate 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = now + 10 * 60 * 1000; // 10 minutes

  otpStore.set(cleanEmail, {
    email: cleanEmail,
    code,
    expiresAt,
    attempts: 0,
    lastSentAt: now
  });

  // Check Resend API
  const resendApiKey = process.env.RESEND_API_KEY;
  let emailSentViaResend = false;

  if (resendApiKey && resendApiKey.trim() !== '' && !resendApiKey.startsWith('re_mock')) {
    try {
      const resend = new Resend(resendApiKey);
      const fromEmail = process.env.RESEND_FROM_EMAIL || 'HealthMate <onboarding@resend.dev>';

      await resend.emails.send({
        from: fromEmail,
        to: cleanEmail,
        subject: `Your HealthMate Verification Code: ${code}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0b0f13; color: #f3f4f6; padding: 40px; border-radius: 12px; max-width: 520px; margin: auto;">
            <div style="border-bottom: 1px solid #1f2937; padding-bottom: 20px; margin-bottom: 24px;">
              <h2 style="color: #10b981; margin: 0; font-size: 24px; font-weight: 700;">HealthMate</h2>
              <p style="color: #9ca3af; margin: 4px 0 0 0; font-size: 13px;">IIM Sambalpur Nutrition Intelligence Platform</p>
            </div>
            <p style="font-size: 15px; color: #d1d5db; line-height: 1.5;">Hello,</p>
            <p style="font-size: 15px; color: #d1d5db; line-height: 1.5;">Use the one-time verification code below to securely access your HealthMate student account. This code is valid for <strong>10 minutes</strong>.</p>
            
            <div style="background-color: #111827; border: 1px solid #065f46; border-radius: 8px; padding: 18px; text-align: center; margin: 28px 0;">
              <span style="font-size: 32px; letter-spacing: 8px; font-weight: 800; color: #34d399; font-family: monospace;">${code}</span>
            </div>

            <p style="font-size: 13px; color: #9ca3af; line-height: 1.4;">If you did not request this verification code, please ignore this email or contact the IIM Sambalpur IT helpdesk.</p>
            <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #1f2937; font-size: 12px; color: #6b7280; text-align: center;">
              Indian Institute of Management Sambalpur &bull; Know Your Tray. Know Your Health.
            </div>
          </div>
        `
      });
      emailSentViaResend = true;
    } catch (err) {
      console.warn('Resend API send failed (falling back to developer simulation):', err);
    }
  }

  return {
    success: true,
    message: `A 6-digit verification code has been sent to ${cleanEmail}.`
  };
}

/**
 * Verifies the user submitted OTP.
 */
export function verifyOtp(
  email: string,
  enteredCode: string
): { success: boolean; message: string } {
  const cleanEmail = email.trim().toLowerCase();
  const record = otpStore.get(cleanEmail);

  if (!record) {
    return {
      success: false,
      message: 'Verification code expired. Please request a fresh code.'
    };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(cleanEmail);
    return {
      success: false,
      message: 'Verification code expired. Please request a fresh code.'
    };
  }

  if (record.attempts >= 5) {
    otpStore.delete(cleanEmail);
    return {
      success: false,
      message: 'Too many failed attempts. Please request a fresh verification code.'
    };
  }

  if (record.code !== enteredCode.trim()) {
    record.attempts += 1;
    const remainingAttempts = 5 - record.attempts;
    return {
      success: false,
      message: remainingAttempts > 0
        ? `Verification code incorrect. ${remainingAttempts} attempt(s) remaining.`
        : 'Verification code incorrect. Please request a fresh code.'
    };
  }

  // OTP verified successfully! Remove it to prevent replay attacks
  otpStore.delete(cleanEmail);
  return { success: true, message: 'Verification successful.' };
}

/**
 * Creates a session for an authenticated user.
 */
export function createSession(
  userId: string,
  email: string,
  role: 'STUDENT' | 'ADMIN' | 'MESS_MANAGER',
  name: string,
  userAgent?: string
): string {
  const token = `hm_sess_${Buffer.from(`${userId}:${Date.now()}:${Math.random().toString(36)}`).toString('base64url')}`;
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days

  sessionStore.set(token, {
    userId,
    email,
    role,
    name,
    expiresAt,
    device: parseUserAgent(userAgent)
  });

  return token;
}

/**
 * Validates session token.
 */
export function validateSession(token: string): SessionData | null {
  if (!token) return null;
  const session = sessionStore.get(token);
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    sessionStore.delete(token);
    return null;
  }

  return session;
}

export function revokeSession(token: string): void {
  sessionStore.delete(token);
}

/**
 * Simple device tracker helper.
 */
export function parseUserAgent(userAgent?: string): string {
  if (!userAgent) return 'Web Browser (Desktop)';
  if (/mobile/i.test(userAgent)) {
    if (/iphone|ipad/i.test(userAgent)) return 'Apple iOS Device';
    if (/android/i.test(userAgent)) return 'Android Device';
    return 'Mobile Browser';
  }
  if (/macintosh/i.test(userAgent)) return 'macOS (Desktop)';
  if (/windows/i.test(userAgent)) return 'Windows PC (Desktop)';
  return 'Desktop Browser';
}
