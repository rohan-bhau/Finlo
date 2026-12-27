import { describe, expect, it } from 'vitest';
import { loginInitSchema, loginVerifyOtpSchema, registerSchema } from './auth.js';

describe('auth schemas', () => {
  it('rejects unknown fields on loginInitSchema', () => {
    const result = loginInitSchema.safeParse({
      email: 'rohan@example.com',
      password: 'Password1',
      role: 'admin',
    });
    expect(result.success).toBe(false);
  });

  it('normalizes email and validates password rules on registerSchema', () => {
    const valid = registerSchema.safeParse({
      name: 'Rohan',
      email: '  ROHAN@Example.com ',
      password: 'Password1',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe('rohan@example.com');
    }

    const weak = registerSchema.safeParse({
      name: 'Rohan',
      email: 'rohan@example.com',
      password: 'passwordonly',
    });
    expect(weak.success).toBe(false);
  });

  it('requires exactly 6 numeric digits for login OTP', () => {
    expect(
      loginVerifyOtpSchema.safeParse({
        challengeId: '1234567890abcdef',
        code: '123456',
      }).success
    ).toBe(true);

    expect(
      loginVerifyOtpSchema.safeParse({
        challengeId: '1234567890abcdef',
        code: '12ab56',
      }).success
    ).toBe(false);
  });
});
