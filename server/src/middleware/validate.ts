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
    let hasError = false;
    const details: Record<string, string[]> = {};

    const collectErrors = (
      flattened: { formErrors: string[]; fieldErrors: Record<string, string[] | undefined> }
    ): void => {
      hasError = true;
      for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
        if (messages && messages.length > 0) {
          details[key] = [...(details[key] ?? []), ...messages];
        }
      }
      if (flattened.formErrors.length > 0) {
        details._form = [...(details._form ?? []), ...flattened.formErrors];
      }
    };

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        collectErrors(result.error.flatten());
      } else {
        req.body = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        collectErrors(result.error.flatten());
      } else {
        req.query = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        collectErrors(result.error.flatten());
      } else {
        req.params = result.data;
      }
    }

    if (hasError) {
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
