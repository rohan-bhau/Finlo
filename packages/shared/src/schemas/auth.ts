import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254, 'Email is too long');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/[0-9]/, 'Password must include a number');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginInitSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

export const loginVerifyOtpSchema = z
  .object({
    challengeId: z.string().min(10, 'Invalid verification challenge'),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  })
  .strict();

export const resendOtpSchema = z
  .object({
    challengeId: z.string().min(10, 'Invalid verification challenge'),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
    newPassword: passwordSchema,
  })
  .strict();

export const googleNativeLoginSchema = z
  .object({
    idToken: z.string().min(20, 'Invalid Google token').max(4096),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInitInput = z.infer<typeof loginInitSchema>;
export type LoginVerifyOtpInput = z.infer<typeof loginVerifyOtpSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type GoogleNativeLoginInput = z.infer<typeof googleNativeLoginSchema>;

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  timezone: string;
  hasCompletedOnboarding: boolean;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUserDto;
}

export interface OtpChallengeResponse {
  challengeId: string;
  maskedEmail: string;
  expiresAt: string;
  resendAvailableAt: string;
}
