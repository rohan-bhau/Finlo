import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ERROR_CODES } from '@finlo/shared';
import { AppError } from '../lib/errors.js';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: Record<string, string[]> = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        Object.assign(details, result.error.flatten().fieldErrors);
      } else {
        req.body = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        Object.assign(details, result.error.flatten().fieldErrors);
      } else {
        req.query = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        Object.assign(details, result.error.flatten().fieldErrors);
      } else {
        req.params = result.data;
      }
    }

    if (Object.keys(details).length > 0) {
      next(
        new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          'Request validation failed',
          details
        )
      );
      return;
    }

    next();
  };
}
