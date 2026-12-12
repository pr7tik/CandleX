import { Router } from 'express';
import { z } from 'zod';
import type { CreateLayoutPayload, SaveLayoutPayload } from '@candlex/shared';
import { env } from '../config/env.js';
import { requireAuth, requireWorkspaceStorage } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  devCreateLayout,
  devDeleteLayout,
  devGetFullLayout,
  devListLayouts,
  devRenameLayout,
  devSaveLayoutSnapshot,
} from '../repositories/devWorkspaceFallback.js';
import {
  createLayout,
  deleteLayout,
  getFullLayout,
  listLayouts,
  renameLayout,
  saveLayoutSnapshot,
} from '../repositories/layoutRepo.js';

const timeframeEnum = z.enum(['1m', '5m', '15m', '30m', '1h', '4h', '1D', '1W', '1M']);
const chartTypeEnum = z.enum(['candlestick', 'bar', 'line', 'area', 'heikin_ashi']);

const layoutBodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  instrument: z.string().min(1).max(32),
  timeframe: timeframeEnum,
  chartType: chartTypeEnum.default('candlestick'),
  settings: z.record(z.string(), z.unknown()),
  watchlist: z.object({
    watchlistIds: z.array(z.string()).max(200),
    redlistIds: z.array(z.string()).max(200),
  }),
  indicators: z.array(z.record(z.string(), z.unknown())).max(30).default([]),
  drawings: z.array(z.record(z.string(), z.unknown())).max(500).default([]),
});

const createLayoutSchema = layoutBodySchema.extend({
  name: z.string().trim().min(1).max(80),
});

const renameLayoutSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const layoutRouter = Router();

layoutRouter.use(requireWorkspaceStorage, requireAuth);

layoutRouter.get('/', async (req, res, next) => {
  try {
    const layouts = env.dbConfigured
      ? await listLayouts(req.user!.id)
      : await devListLayouts(req.user!.id);
    res.json({ layouts });
  } catch (err) {
    next(err);
  }
});

layoutRouter.get('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!UUID_RE.test(id)) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    const layout = env.dbConfigured
      ? await getFullLayout(req.user!.id, id)
      : await devGetFullLayout(req.user!.id, id);
    if (!layout) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    res.json({ layout });
  } catch (err) {
    next(err);
  }
});

layoutRouter.post('/', validateBody(createLayoutSchema), async (req, res, next) => {
  try {
    const payload = res.locals.validatedBody as unknown as CreateLayoutPayload;
    const layout = env.dbConfigured
      ? await createLayout(req.user!.id, payload)
      : await devCreateLayout(req.user!.id, payload);
    res.status(201).json({ layout });
  } catch (err) {
    next(err);
  }
});

layoutRouter.patch('/:id', validateBody(renameLayoutSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!UUID_RE.test(id)) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    const { name } = res.locals.validatedBody as z.infer<typeof renameLayoutSchema>;
    const layout = env.dbConfigured
      ? await renameLayout(req.user!.id, id, name)
      : await devRenameLayout(req.user!.id, id, name);
    if (!layout) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    res.json({ layout });
  } catch (err) {
    next(err);
  }
});

layoutRouter.put('/:id', validateBody(layoutBodySchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!UUID_RE.test(id)) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    const payload = res.locals.validatedBody as unknown as SaveLayoutPayload;
    const layout = env.dbConfigured
      ? await saveLayoutSnapshot(req.user!.id, id, payload)
      : await devSaveLayoutSnapshot(req.user!.id, id, payload);
    if (!layout) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    res.json({ layout });
  } catch (err) {
    next(err);
  }
});

layoutRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!UUID_RE.test(id)) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    const deleted = env.dbConfigured
      ? await deleteLayout(req.user!.id, id)
      : await devDeleteLayout(req.user!.id, id);
    if (!deleted) {
      next(new AppError('Layout not found.', 404));
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
