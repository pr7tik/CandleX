import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../auth/authService.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

export interface AuthenticatedUser {
  id: string;
  userId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function requireDbConfigured(_req: Request, _res: Response, next: NextFunction): void {
  if (!env.dbConfigured) {
    next(new AppError('PostgreSQL database is not configured (set DATABASE_URL in .env).', 503));
    return;
  }
  next();
}

export function requireWorkspaceStorage(_req: Request, _res: Response, next: NextFunction): void {
  if (!env.dbConfigured && env.NODE_ENV === 'production') {
    next(new AppError('PostgreSQL database is not configured (set DATABASE_URL in .env).', 503));
    return;
  }
  next();
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new AppError('Authentication required.', 401));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      userId: payload.userId,
    };
    next();
  } catch {
    next(new AppError('Invalid or expired authentication token.', 401));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      userId: payload.userId,
    };
  } catch {
    // Ignore invalid optional token
  }
  next();
}
