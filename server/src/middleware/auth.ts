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

    const session = await prisma.session.findUnique({
      where: { token },
      include: {
        user: {
          select: { id: true, email: true },
        },
      },
    });

    if (!session || session.expiresAt <= new Date()) {
      throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Session expired or invalid');
    }

    req.auth = Object.freeze({
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
    });

    next();
  } catch (err) {
    next(err);
  }
}
