import { describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.PORT = '4000';
process.env.APP_TIMEZONE = 'Asia/Dhaka';
process.env.CORS_ORIGINS = 'http://localhost:8081';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/finlo';
process.env.BETTER_AUTH_SECRET = 'test-secret-key-with-at-least-32-characters';
process.env.BETTER_AUTH_URL = 'http://localhost:4000';
process.env.OTP_PEPPER = 'test-otp-pepper-with-at-least-32-characters';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret';
process.env.SMTP_HOST = 'smtp.example.com';
process.env.SMTP_PORT = '587';
process.env.SMTP_USER = 'user@example.com';
process.env.SMTP_PASS = 'app-password';
process.env.EMAIL_FROM = 'Finlo <user@example.com>';

const { createNumericOtp, hashOtpCode, maskEmailAddress, verifyOtpHash } = await import(
  './otp.js'
);

describe('otp helpers', () => {
  it('creates 6-digit numeric OTP codes', () => {
    const code = createNumericOtp();
    expect(code).toMatch(/^\d{6}$/);
  });

  it('verifies matching OTP bound to its challenge id and rejects mismatches', () => {
    const challengeId = 'challenge-abc-123';
    const code = '482910';
    const hash = hashOtpCode(code, challengeId);

    expect(verifyOtpHash(code, challengeId, hash)).toBe(true);
    expect(verifyOtpHash('482911', challengeId, hash)).toBe(false);
    expect(verifyOtpHash(code, 'other-challenge', hash)).toBe(false);
  });

  it('masks email addresses safely', () => {
    expect(maskEmailAddress('rohan@gmail.com')).toBe('ro***@gmail.com');
    expect(maskEmailAddress('ab@gmail.com')).toBe('a***@gmail.com');
  });
});
