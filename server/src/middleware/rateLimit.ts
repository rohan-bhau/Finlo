import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '@finlo/shared';

function buildRateLimitResponse(message: string) {
  return {
    success: false as const,
    error: {
      code: ERROR_CODES.RATE_LIMITED,
      message,
    },
  };
}

export const authLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse('Too many sign-in attempts. Try again in 15 minutes.'),
});

export const authOtpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse('Too many verification attempts. Try again later.'),
});

export const authPasswordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse('Too many password reset requests. Try again later.'),
});

export const apiStandardLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse('Too many requests. Slow down and retry.'),
});

export const aiCoachLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse('AI Coach hourly limit reached. Try again later.'),
});
