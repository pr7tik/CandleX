import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from './errorHandler.js';

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new AppError(
          'Invalid query parameters',
          400,
          'VALIDATION_ERROR',
          result.error.flatten().fieldErrors,
        ),
      );
      return;
    }
    res.locals.query = result.data;
    next();
  };
}