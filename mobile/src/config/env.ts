import { z } from 'zod';

const mobileEnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.string().url('EXPO_PUBLIC_API_URL must be a valid URL'),
});

const parsed = mobileEnvSchema.safeParse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});

if (!parsed.success) {
  throw new Error(
    `Missing required mobile environment variable: ${parsed.error.issues
      .map((i) => i.message)
      .join(', ')}`
  );
}

export const mobileEnv = Object.freeze(parsed.data);
