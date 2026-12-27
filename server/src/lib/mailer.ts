import nodemailer from 'nodemailer';
import type { OtpPurpose } from '@prisma/client';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const hasSmtpConfig = Boolean(
  env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASS && env.EMAIL_FROM
);

const transporter = hasSmtpConfig
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    })
  : null;

const PURPOSE_SUBJECTS: Record<OtpPurpose, string> = {
  LOGIN: 'Your Finlo sign-in verification code',
  REGISTER: 'Verify your Finlo account',
  PASSWORD_RESET: 'Reset your Finlo password',
};

const PURPOSE_HEADINGS: Record<OtpPurpose, string> = {
  LOGIN: 'Sign-in verification',
  REGISTER: 'Confirm your email address',
  PASSWORD_RESET: 'Password reset code',
};

export async function sendOtpEmail(
  recipientEmail: string,
  code: string,
  purpose: OtpPurpose
): Promise<void> {
  if (env.NODE_ENV === 'test') {
    return;
  }

  if (!transporter || !env.EMAIL_FROM) {
    logger.info({ recipientEmail, purpose, devOtpCode: code }, 'SMTP not configured; dev OTP');
    return;
  }

  const subject = PURPOSE_SUBJECTS[purpose];
  const heading = PURPOSE_HEADINGS[purpose];

  const html = [
    '<div style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif; max-width: 440px; margin: 0 auto; padding: 24px; color: #0f172a;">',
    '<h2 style="margin: 0 0 12px; font-size: 20px; color: #059669;">Finlo</h2>',
    `<p style="margin: 0 0 16px; font-size: 15px; line-height: 1.5;">${heading}. Enter this 6-digit code in the app:</p>`,
    `<div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; padding: 16px; background: #f1f5f9; border-radius: 8px; text-align: center; color: #0f172a;">${code}</div>`,
    '<p style="margin: 16px 0 0; font-size: 13px; color: #475569;">This code expires in 5 minutes. If you did not request it, ignore this email.</p>',
    '</div>',
  ].join('');

  try {
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject,
      text: `${heading}: ${code}. This code expires in 5 minutes.`,
      html,
    });
  } catch (err) {
    logger.error({ err, purpose }, 'Failed to deliver OTP email');
    throw err;
  }
}
