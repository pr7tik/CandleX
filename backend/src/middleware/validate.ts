import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from './errorHandler.js';

export function validateQuery<TSchema extends ZodTypeAny>(schema: TSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const details = result.error.issues.map((i) => `${i.path.join('.') || 'query'}: ${i.message}`);
      next(new AppError(`Invalid query parameters (${details.join('; ')})`, 400));
      return;
    }
    res.locals.validatedQuery = result.data;
    next();
  };
}

export function validateBody<TSchema extends ZodTypeAny>(schema: TSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`);
      next(new AppError(`Invalid request body (${details.join('; ')})`, 400));
      return;
    }
    res.locals.validatedBody = result.data;
    next();
  };
}
