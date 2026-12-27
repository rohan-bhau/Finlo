import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma.js';

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

export async function idempotencyGuard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const rawKey = req.get('Idempotency-Key');
  const userId = req.auth?.userId;

  if (!rawKey || !userId || rawKey.trim().length === 0 || rawKey.length > 128) {
    next();
    return;
  }

  const key = rawKey.trim();

  try {
    const existing = await prisma.idempotencyRecord.findUnique({
      where: { userId_key: { userId, key } },
    });

    if (existing && existing.expiresAt > new Date()) {
      res.status(existing.responseStatus).json(existing.responseBodyJson);
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        void prisma.idempotencyRecord
          .upsert({
            where: { userId_key: { userId, key } },
            create: {
              userId,
              key,
              endpoint: req.originalUrl,
              responseStatus: res.statusCode,
              responseBodyJson: body as object,
              expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
            },
            update: {
              responseStatus: res.statusCode,
              responseBodyJson: body as object,
              expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
            },
          })
          .catch(() => {
            // Non-fatal: response already succeeded
          });
      }
      return originalJson(body);
    }) as Response['json'];

    next();
  } catch (err) {
    next(err);
  }
}
