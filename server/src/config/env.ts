import 'dotenv/config';
import { z } from 'zod';

const optionalString = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().min(1).optional()
);

const optionalPort = z.preprocess(
  (val) => (val === '' || val === undefined ? undefined : val),
  z.coerce.number().int().min(1).max(65535).optional()
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().min(1).max(65535),
    CORS_ORIGINS: z
      .string()
      .min(1)
      .transform((raw) =>
        raw
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      )
      .refine((origins) => origins.length > 0 && !origins.includes('*'), {
        message: 'CORS_ORIGINS must be an explicit allowlist and must not contain *',
      }),
    DATABASE_URL: z.string().url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.string().url(),
    OTP_PEPPER: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    SMTP_HOST: optionalString,
    SMTP_PORT: optionalPort,
    SMTP_USER: optionalString,
    SMTP_PASS: optionalString,
    EMAIL_FROM: optionalString,
    CEREBRAS_API_KEY: optionalString,
    GROQ_API_KEY: optionalString,
    CLOUDFLARE_ACCOUNT_ID: optionalString,
    CLOUDFLARE_AI_TOKEN: optionalString,
    OPENROUTER_API_KEY: optionalString,
    CREATOR_NAME: optionalString,
    CREATOR_WEBSITE: optionalString,
    CREATOR_GITHUB: optionalString,
    CREATOR_LINKEDIN: optionalString,
    CREATOR_PHONE: optionalString,
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      const requiredSmtp: Array<keyof typeof data> = [
        'SMTP_HOST',
        'SMTP_PORT',
        'SMTP_USER',
        'SMTP_PASS',
        'EMAIL_FROM',
      ];
      for (const field of requiredSmtp) {
        if (!data[field]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: `${field} is required in production`,
          });
        }
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const missing = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid server environment configuration:\n${missing}`);
}

export const env = Object.freeze(parsed.data);
export type ServerEnv = typeof env;
