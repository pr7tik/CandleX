import { Router } from 'express';
import { z } from 'zod';
import type { ChartSettings } from '@candlex/shared';
import { env } from '../config/env.js';
import { requireAuth, requireWorkspaceStorage } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  devGetChartSettingsByUser,
  devUpsertChartSettingsByUser,
} from '../repositories/devWorkspaceFallback.js';
import { getChartSettingsByUser, upsertChartSettingsByUser } from '../repositories/settingsRepo.js';

const chartSettingsSchema = z.object({
  theme: z.enum(['dark', 'light']),
  backgroundColor: z.string().min(1).max(32),
  gridColor: z.string().min(1).max(32),
  textColor: z.string().min(1).max(32),
  bullishColor: z.string().min(1).max(32),
  bearishColor: z.string().min(1).max(32),
  bullishWickColor: z.string().min(1).max(32),
  bearishWickColor: z.string().min(1).max(32),
  bullishBorderColor: z.string().min(1).max(32),
  bearishBorderColor: z.string().min(1).max(32),
  crosshairColor: z.string().min(1).max(32),
  crosshairMode: z.enum(['normal', 'magnet', 'hidden']),
  showGrid: z.boolean(),
  cleanChart: z.boolean(),
  autoScale: z.boolean(),
  priceScaleMode: z.enum(['normal', 'logarithmic', 'percentage']),
  showQuickToolsBar: z.boolean(),
  showPositionProgressLine: z.boolean().optional(),
  timezone: z.enum(['UTC', 'UTC-4', 'UTC-5']).optional(),
  scrollSensitivity: z.number().optional(),
});

export const settingsRouter = Router();

settingsRouter.use(requireWorkspaceStorage, requireAuth);

settingsRouter.get('/', async (req, res, next) => {
  try {
    const settings = env.dbConfigured
      ? await getChartSettingsByUser(req.user!.id)
      : await devGetChartSettingsByUser(req.user!.id);
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/', validateBody(chartSettingsSchema), async (req, res, next) => {
  try {
    const payload = res.locals.validatedBody as ChartSettings;
    const settings = env.dbConfigured
      ? await upsertChartSettingsByUser(req.user!.id, payload)
      : await devUpsertChartSettingsByUser(req.user!.id, payload);
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});
