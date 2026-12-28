import { Router } from 'express';
import {
  forgotPasswordSchema,
  googleNativeLoginSchema,
  loginInitSchema,
  loginVerifyOtpSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
} from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import {
  authLoginLimiter,
  authOtpVerifyLimiter,
  authPasswordResetLimiter,
} from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import {
  forgotPasswordController,
  googleNativeLoginController,
  loginInitController,
  loginVerifyOtpController,
  logoutController,
  registerController,
  resendOtpController,
  resetPasswordController,
  sessionController,
} from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', authLoginLimiter, validate({ body: registerSchema }), registerController);
authRouter.post('/login-init', authLoginLimiter, validate({ body: loginInitSchema }), loginInitController);
authRouter.post(
  '/login-verify-otp',
  authOtpVerifyLimiter,
  validate({ body: loginVerifyOtpSchema }),
  loginVerifyOtpController
);
authRouter.post('/resend-otp', authOtpVerifyLimiter, validate({ body: resendOtpSchema }), resendOtpController);
authRouter.post(
  '/forgot-password',
  authPasswordResetLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPasswordController
);
authRouter.post(
  '/reset-password',
  authPasswordResetLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordController
);

authRouter.post(
  '/google-native',
  authLoginLimiter,
  validate({ body: googleNativeLoginSchema }),
  googleNativeLoginController
);

authRouter.get('/session', requireAuth, sessionController);
authRouter.post('/logout', requireAuth, logoutController);
