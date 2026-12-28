import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.PORT = '4000';
process.env.CORS_ORIGINS = 'http://localhost:8081';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/finlo';
process.env.BETTER_AUTH_SECRET = 'test-secret-key-with-at-least-32-characters';
process.env.BETTER_AUTH_URL = 'http://localhost:4000';
process.env.OTP_PEPPER = 'test-otp-pepper-with-at-least-32-characters';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret';

const { createApp } = await import('./app.js');

describe('Express security guards and route contracts', () => {
  const app = createApp();
  let server: ReturnType<typeof app.listen>;
  let baseUrl = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('returns 200 on /health with helmet security headers', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = (await res.json()) as { success: boolean; data: { status: string } };
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
  });

  it('rejects unauthenticated requests with 401 across all protected endpoints', async () => {
    const protectedEndpoints = [
      '/api/auth/session',
      '/api/wallets',
      '/api/categories',
      '/api/income-sources',
      '/api/charges/rules',
      '/api/charges/monthly-usage',
      '/api/transactions',
      '/api/transactions/suggestions',
      '/api/months',
      '/api/months/current/dashboard',
      '/api/months/2026-12',
      '/api/budgets',
      '/api/profile',
      '/api/profile/sessions',
      '/api/profile/export',
      '/api/ai/insights',
    ];

    for (const path of protectedEndpoints) {
      const res = await fetch(`${baseUrl}${path}`);
      const body = (await res.json()) as { success: boolean; error: { code: string } };
      expect(res.status, `${path} must return 401`).toBe(401);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    }

    const protectedPostEndpoints = [
      '/api/ai/chat',
      '/api/ai/transcribe',
      '/api/ai/drafts/fake-id/confirm',
      '/api/ai/drafts/fake-id/cancel',
    ];

    for (const path of protectedPostEndpoints) {
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const body = (await res.json()) as { success: boolean; error: { code: string } };
      expect(res.status, `POST ${path} must return 401`).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects unknown fields on login-init via strict Zod validation', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login-init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'rohan@example.com',
        password: 'Password1',
        injectedField: true,
      }),
    });
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    expect(res.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns structured 404 JSON on unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    expect(res.status).toBe(404);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});
