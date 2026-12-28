import type { NextFunction, Request, Response } from 'express';
import {
  completePasswordReset,
  getAuthenticatedSessionUser,
  initiateEmailLogin,
  registerUser,
  requestPasswordReset,
  resendLoginOtp,
  revokeCurrentSession,
  signInWithGoogleIdToken,
  verifyLoginOtp,
} from './auth.service.js';

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await registerUser(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function loginInitController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await initiateEmailLogin(req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function loginVerifyOtpController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await verifyLoginOtp(req.body, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function resendOtpController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await resendLoginOtp(req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await requestPasswordReset(req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await completePasswordReset(req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function sessionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await getAuthenticatedSessionUser(req.auth!.userId);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await revokeCurrentSession(req.auth!.sessionId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function googleNativeLoginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await signInWithGoogleIdToken(req.body, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
