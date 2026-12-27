import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_RESENDS = 3;

export function createNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(code: string, challengeId: string): string {
  return crypto
    .createHmac('sha256', env.OTP_PEPPER)
    .update(`${challengeId}:${code}`)
    .digest('hex');
}

export function verifyOtpHash(code: string, challengeId: string, expectedHash: string): boolean {
  const actualHash = hashOtpCode(code, challengeId);
  const actualBuf = Buffer.from(actualHash, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) {
    return '***';
  }
  if (local.length <= 2) {
    return `${local[0] ?? '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}
