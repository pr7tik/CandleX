import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth, requireWorkspaceStorage } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  devGetWatchlistsByUser,
  devReplaceWatchlistItems,
} from '../repositories/devWorkspaceFallback.js';
import { getWatchlistsByUser, replaceWatchlistItems } from '../repositories/watchlistRepo.js';

const updateListSchema = z.object({
  instruments: z.array(z.string().min(1).max(32)).max(200),
});

export const watchlistRouter = Router();

watchlistRouter.use(requireWorkspaceStorage, requireAuth);

watchlistRouter.get('/', async (req, res, next) => {
  try {
    const lists = env.dbConfigured
      ? await getWatchlistsByUser(req.user!.id)
      : await devGetWatchlistsByUser(req.user!.id);
    res.json(lists);
  } catch (err) {
    next(err);
  }
});

watchlistRouter.put('/:listType', validateBody(updateListSchema), async (req, res, next) => {
  try {
    const { listType } = req.params;
    if (listType !== 'watchlist' && listType !== 'redlist') {
      next(new AppError('listType must be "watchlist" or "redlist".', 400));
      return;
    }

    const { instruments } = res.locals.validatedBody as z.infer<typeof updateListSchema>;
    const saved = env.dbConfigured
      ? await replaceWatchlistItems(req.user!.id, listType, instruments)
      : await devReplaceWatchlistItems(req.user!.id, listType, instruments);
    res.json({ listType, instruments: saved });
  } catch (err) {
    next(err);
  }
});
