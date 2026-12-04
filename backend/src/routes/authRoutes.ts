import { Router } from 'express';
import { z } from 'zod';
import { hashPassword, signAccessToken, verifyPassword } from '../auth/authService.js';
import {
  devCreateUser,
  devFindUserById,
  devFindUserByLoginId,
  devUpdateUserAvatar,
} from '../auth/devAuthFallback.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { authRateLimiter, userApiRateLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import {
  createUser,
  findUserById,
  findUserByLoginId,
  mapUserRow,
  updateUserAvatar,
} from '../repositories/userRepo.js';

const credentialsSchema = z.object({
  userId: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(32, 'Username cannot exceed 32 characters')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, _, ., or -'),
  password: z
    .string()
    .min(4, 'Password must be at least 4 characters')
    .max(128),
  avatarUrl: z.string().max(700_000).nullable().optional(),
});

const RASTER_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

const avatarSchema = z.object({
  avatarUrl: z
    .string()
    .max(700_000)
    .refine(
      (val) =>
        val.startsWith('preset:') ||
        RASTER_DATA_URL_RE.test(val) ||
        val.startsWith('/assets/'),
      'Invalid avatar format',
    )
    .nullable(),
});

function ensureAuthAvailable(): void {
  if (!env.dbConfigured && env.NODE_ENV === 'production') {
    throw new AppError('PostgreSQL database is not configured.', 503);
  }
}

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(credentialsSchema),
  async (_req, res, next) => {
    try {
      ensureAuthAvailable();
      const { userId, password, avatarUrl } = res.locals.validatedBody as z.infer<
        typeof credentialsSchema
      >;

      const existing = env.dbConfigured
        ? await findUserByLoginId(userId)
        : await devFindUserByLoginId(userId);
      if (existing) {
        next(new AppError('This username is already taken.', 409));
        return;
      }

      const passwordHash = await hashPassword(password);
      const user = env.dbConfigured
        ? await createUser(userId, passwordHash, avatarUrl ?? 'preset:aurora')
        : await devCreateUser(userId, passwordHash, avatarUrl ?? 'preset:aurora');
      const token = signAccessToken({
        sub: user.id,
        userId: user.userId,
      });

      res.status(201).json({ token, user });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(credentialsSchema.pick({ userId: true, password: true })),
  async (_req, res, next) => {
    try {
      ensureAuthAvailable();
      const { userId, password } = res.locals.validatedBody as {
        userId: string;
        password: string;
      };

      if (env.dbConfigured) {
        const userRow = await findUserByLoginId(userId);
        if (!userRow || !(await verifyPassword(password, userRow.password_hash))) {
          next(new AppError('Invalid username or password.', 401));
          return;
        }
        const user = mapUserRow(userRow);
        const token = signAccessToken({ sub: user.id, userId: user.userId });
        res.json({ token, user });
        return;
      }

      const devUser = await devFindUserByLoginId(userId);
      if (!devUser || !(await verifyPassword(password, devUser.passwordHash))) {
        next(new AppError('Invalid username or password.', 401));
        return;
      }
      const token = signAccessToken({ sub: devUser.id, userId: devUser.userId });
      res.json({
        token,
        user: {
          id: devUser.id,
          userId: devUser.userId,
          avatarUrl: devUser.avatarUrl,
          createdAt: devUser.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get('/me', userApiRateLimiter, requireAuth, async (req, res, next) => {
  try {
    ensureAuthAvailable();
    const user = env.dbConfigured
      ? await findUserById(req.user!.id)
      : await devFindUserById(req.user!.id);
    if (!user) {
      next(new AppError('User account not found.', 404));
      return;
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/avatar', userApiRateLimiter, requireAuth, validateBody(avatarSchema), async (req, res, next) => {
  try {
    ensureAuthAvailable();
    const { avatarUrl } = res.locals.validatedBody as z.infer<typeof avatarSchema>;
    const user = env.dbConfigured
      ? await updateUserAvatar(req.user!.id, avatarUrl)
      : await devUpdateUserAvatar(req.user!.id, avatarUrl);
    if (!user) {
      next(new AppError('User account not found.', 404));
      return;
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
