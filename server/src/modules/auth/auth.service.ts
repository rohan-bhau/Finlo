import crypto from 'node:crypto';
import type { OtpPurpose, User } from '@prisma/client';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import {
  ERROR_CODES,
  type AuthSessionResponse,
  type AuthUserDto,
  type ForgotPasswordInput,
  type GoogleNativeLoginInput,
  type LoginInitInput,
  type LoginVerifyOtpInput,
  type OtpChallengeResponse,
  type RegisterInput,
  type ResendOtpInput,
  type ResetPasswordInput,
} from '@finlo/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import { sendOtpEmail } from '../../lib/mailer.js';
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  createNumericOtp,
  hashOtpCode,
  maskEmailAddress,
  verifyOtpHash,
} from '../../lib/otp.js';
import { seedUserDefaults } from './auth.seed.js';
import {
  invalidateSessionCacheById,
  invalidateSessionCacheByUser,
} from '../../middleware/auth.js';

// Keep user signed in until manual sign-out or explicit session revocation
const SESSION_TTL_MS = 10 * 365 * 24 * 60 * 60 * 1000;

function toAuthUserDto(user: User): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image,
    timezone: user.timezone,
    hasCompletedOnboarding: user.hasCompletedOnboarding,
  };
}

async function createOtpChallenge(
  userId: string,
  email: string,
  purpose: OtpPurpose
): Promise<OtpChallengeResponse> {
  const now = Date.now();
  const expiresAt = new Date(now + OTP_TTL_MS);
  const resendAvailableAt = new Date(now + OTP_RESEND_COOLDOWN_MS);
  const code = createNumericOtp();
  const challengeId = crypto.randomBytes(16).toString('hex');
  const codeHash = hashOtpCode(code, challengeId);

  await prisma.loginOtpChallenge.create({
    data: {
      id: challengeId,
      userId,
      purpose,
      codeHash,
      maxAttempts: OTP_MAX_ATTEMPTS,
      resendAvailableAt,
      expiresAt,
    },
  });

  await sendOtpEmail(email, code, purpose);

  return {
    challengeId,
    maskedEmail: maskEmailAddress(email),
    expiresAt: expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
  };
}

export async function registerUser(input: RegisterInput): Promise<OtpChallengeResponse> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        emailVerified: false,
      },
    });

    await tx.account.create({
      data: {
        userId: createdUser.id,
        accountId: createdUser.id,
        providerId: 'credential',
        password: passwordHash,
      },
    });

    await seedUserDefaults(tx, createdUser.id);
    return createdUser;
  });

  return createOtpChallenge(user.id, user.email, 'REGISTER');
}

export async function initiateEmailLogin(
  input: LoginInitInput
): Promise<OtpChallengeResponse> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: {
      accounts: {
        where: { providerId: 'credential' },
        take: 1,
      },
    },
  });

  const credentialAccount = user?.accounts[0];
  if (!user || !credentialAccount?.password) {
    throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Invalid email or password');
  }

  const isPasswordValid = await verifyPassword({
    hash: credentialAccount.password,
    password: input.password,
  });

  if (!isPasswordValid) {
    throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Invalid email or password');
  }

  return createOtpChallenge(user.id, user.email, 'LOGIN');
}

export async function verifyLoginOtp(
  input: LoginVerifyOtpInput,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<AuthSessionResponse> {
  const challenge = await prisma.loginOtpChallenge.findUnique({
    where: { id: input.challengeId },
    include: { user: true },
  });

  if (!challenge || challenge.consumedAt || challenge.purpose === 'PASSWORD_RESET') {
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'Invalid or already used verification code');
  }

  if (challenge.expiresAt <= new Date()) {
    throw new AppError(400, ERROR_CODES.OTP_EXPIRED, 'Verification code has expired');
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    throw new AppError(429, ERROR_CODES.OTP_LOCKED, 'Too many wrong attempts. Request a new login.');
  }

  const isValid = verifyOtpHash(input.code, challenge.id, challenge.codeHash);
  if (!isValid) {
    const updatedAttempts = challenge.attempts + 1;
    await prisma.loginOtpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: updatedAttempts },
    });

    if (updatedAttempts >= challenge.maxAttempts) {
      throw new AppError(
        429,
        ERROR_CODES.OTP_LOCKED,
        'Too many wrong attempts. Request a new login.'
      );
    }
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'Incorrect verification code');
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const verifiedUser = await prisma.$transaction(async (tx) => {
    await tx.loginOtpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    const user = await tx.user.update({
      where: { id: challenge.userId },
      data: { emailVerified: true },
    });

    await tx.session.create({
      data: {
        userId: user.id,
        token,
        expiresAt: sessionExpiresAt,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    return user;
  });

  return {
    token,
    user: toAuthUserDto(verifiedUser),
  };
}

export async function resendLoginOtp(input: ResendOtpInput): Promise<OtpChallengeResponse> {
  const challenge = await prisma.loginOtpChallenge.findUnique({
    where: { id: input.challengeId },
    include: { user: true },
  });

  if (!challenge || challenge.consumedAt) {
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'Verification session not found');
  }

  if (challenge.resendCount >= OTP_MAX_RESENDS) {
    throw new AppError(429, ERROR_CODES.RATE_LIMITED, 'Maximum resend limit reached. Sign in again.');
  }

  const now = Date.now();
  if (challenge.resendAvailableAt.getTime() > now) {
    throw new AppError(429, ERROR_CODES.OTP_COOLDOWN, 'Please wait before requesting another code');
  }

  const code = createNumericOtp();
  const codeHash = hashOtpCode(code, challenge.id);
  const expiresAt = new Date(now + OTP_TTL_MS);
  const resendAvailableAt = new Date(now + OTP_RESEND_COOLDOWN_MS);

  await prisma.loginOtpChallenge.update({
    where: { id: challenge.id },
    data: {
      codeHash,
      attempts: 0,
      resendCount: { increment: 1 },
      expiresAt,
      resendAvailableAt,
    },
  });

  await sendOtpEmail(challenge.user.email, code, challenge.purpose);

  return {
    challengeId: challenge.id,
    maskedEmail: maskEmailAddress(challenge.user.email),
    expiresAt: expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
  };
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<{ sent: true }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (user) {
    await createOtpChallenge(user.id, user.email, 'PASSWORD_RESET');
  }
  return { sent: true };
}

export async function completePasswordReset(input: ResetPasswordInput): Promise<{ reset: true }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'Invalid or expired reset code');
  }

  const challenge = await prisma.loginOtpChallenge.findFirst({
    where: {
      userId: user.id,
      purpose: 'PASSWORD_RESET',
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!challenge || challenge.attempts >= challenge.maxAttempts) {
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'Invalid or expired reset code');
  }

  const isValid = verifyOtpHash(input.code, challenge.id, challenge.codeHash);
  if (!isValid) {
    await prisma.loginOtpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'Invalid or expired reset code');
  }

  const newHash = await hashPassword(input.newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.loginOtpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    const existingCredential = await tx.account.findFirst({
      where: { userId: user.id, providerId: 'credential' },
    });

    if (existingCredential) {
      await tx.account.update({
        where: { id: existingCredential.id },
        data: { password: newHash },
      });
    } else {
      await tx.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: 'credential',
          password: newHash,
        },
      });
    }

    await tx.session.deleteMany({ where: { userId: user.id } });
  });

  invalidateSessionCacheByUser(user.id);
  return { reset: true };
}

export async function getAuthenticatedSessionUser(userId: string): Promise<AuthUserDto> {
  const found = await prisma.user.findUnique({ where: { id: userId } });
  if (!found) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Session invalid');
  }

  // Only seed defaults when a brand-new OAuth account has not yet been seeded
  if (!found.hasCompletedOnboarding) {
    const walletCount = await prisma.wallet.count({ where: { userId: found.id } });
    if (walletCount === 0) {
      await prisma.$transaction((tx) => seedUserDefaults(tx, found.id));
    }
  }

  return toAuthUserDto(found);
}

export async function revokeCurrentSession(sessionId: string): Promise<{ loggedOut: true }> {
  await prisma.session.deleteMany({ where: { id: sessionId } });
  invalidateSessionCacheById(sessionId);
  return { loggedOut: true };
}

interface GoogleTokenInfoPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  exp?: string;
}

export async function signInWithGoogleIdToken(
  input: GoogleNativeLoginInput,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<AuthSessionResponse> {
  const verifyResp = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.idToken)}`
  );

  if (!verifyResp.ok) {
    throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Invalid Google ID token');
  }

  const payload = (await verifyResp.json()) as GoogleTokenInfoPayload;

  const isIssuerValid =
    payload.iss === 'https://accounts.google.com' || payload.iss === 'accounts.google.com';
  const isEmailVerified = payload.email_verified === 'true' || payload.email_verified === true;
  const expMs = Number(payload.exp ?? 0) * 1000;

  if (
    !payload.sub ||
    !payload.email ||
    payload.aud !== env.GOOGLE_CLIENT_ID ||
    !isIssuerValid ||
    !isEmailVerified ||
    expMs <= Date.now()
  ) {
    throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Google token verification failed');
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const displayName = (payload.name?.trim() || normalizedEmail.split('@')[0] || 'Finlo User').slice(
    0,
    80
  );
  const token = crypto.randomBytes(32).toString('base64url');
  const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const user = await prisma.$transaction(async (tx) => {
    let existing = await tx.user.findUnique({ where: { email: normalizedEmail } });

    if (!existing) {
      existing = await tx.user.create({
        data: {
          name: displayName,
          email: normalizedEmail,
          emailVerified: true,
          image: payload.picture ?? null,
        },
      });
      await seedUserDefaults(tx, existing.id);
    } else if (!existing.emailVerified || (!existing.image && payload.picture)) {
      existing = await tx.user.update({
        where: { id: existing.id },
        data: {
          emailVerified: true,
          ...(payload.picture && !existing.image ? { image: payload.picture } : {}),
        },
      });
    }

    const existingGoogleAccount = await tx.account.findFirst({
      where: { userId: existing.id, providerId: 'google' },
    });

    if (!existingGoogleAccount) {
      await tx.account.create({
        data: {
          userId: existing.id,
          accountId: payload.sub!,
          providerId: 'google',
        },
      });
    }

    await tx.session.create({
      data: {
        userId: existing.id,
        token,
        expiresAt: sessionExpiresAt,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    return existing;
  });

  return {
    token,
    user: toAuthUserDto(user),
  };
}
