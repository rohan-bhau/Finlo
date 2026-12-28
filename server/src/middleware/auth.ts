import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '@finlo/shared';
import { prisma } from '../config/prisma.js';
import { AppError } from '../lib/errors.js';

export interface AuthContext {
  readonly userId: string;
  readonly sessionId: string;
  readonly email: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

interface CachedSession {
  auth: AuthContext;
  expiresAtMs: number;
  cachedUntilMs: number;
}

const SESSION_CACHE_TTL_MS = 60 * 1000;
const sessionCache = new Map<string, CachedSession>();

export function invalidateSessionCacheByUser(userId: string): void {
  for (const [token, entry] of sessionCache.entries()) {
    if (entry.auth.userId === userId) {
      sessionCache.delete(token);
    }
  }
}

export function invalidateSessionCacheById(sessionId: string): void {
  for (const [token, entry] of sessionCache.entries()) {
    if (entry.auth.sessionId === sessionId) {
      sessionCache.delete(token);
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required');
    }

    const nowMs = Date.now();
    const cached = sessionCache.get(token);
    if (cached && cached.cachedUntilMs > nowMs && cached.expiresAtMs > nowMs) {
      req.auth = cached.auth;
      next();
      return;
    }

    const session = await prisma.session.findUnique({
      where: { token },
      include: {
        user: {
          select: { id: true, email: true },
        },
      },
    });

    if (!session || session.expiresAt.getTime() <= nowMs) {
      sessionCache.delete(token);
      throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Session expired or invalid');
    }

    const authContext: AuthContext = Object.freeze({
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
    });

    sessionCache.set(token, {
      auth: authContext,
      expiresAtMs: session.expiresAt.getTime(),
      cachedUntilMs: nowMs + SESSION_CACHE_TTL_MS,
    });

    req.auth = authContext;

    next();
  } catch (err) {
    next(err);
  }
}
