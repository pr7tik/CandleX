import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth, requireWorkspaceStorage } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  devCreateSavedIndicator,
  devDeleteSavedIndicator,
  devListSavedIndicators,
  devUpdateSavedIndicator,
} from '../repositories/devWorkspaceFallback.js';
import {
  createSavedIndicator,
  deleteSavedIndicator,
  listSavedIndicators,
  updateSavedIndicator,
} from '../repositories/indicatorRepo.js';

const inputSchemaItem = z.object({
  key: z.string().min(1).max(40),
  label: z.string().min(1).max(60),
  defaultValue: z.number(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
});

const plotStyleSchema = z.object({
  color: z.string().min(1).max(32),
  lineWidth: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

const savedIndicatorSchema = z.object({
  name: z.string().trim().min(1).max(80),
  shortName: z.string().trim().min(1).max(20).default('CUSTOM'),
  description: z.string().max(400).default(''),
  language: z.enum(['typescript', 'javascript']).default('typescript'),
  code: z.string().min(1).max(50_000),
  inputSchema: z.array(inputSchemaItem).default([]),
  defaultPlotStyles: z.record(z.string(), plotStyleSchema).default({}),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const indicatorRouter = Router();

indicatorRouter.use(requireWorkspaceStorage, requireAuth);

indicatorRouter.get('/', async (req, res, next) => {
  try {
    const indicators = env.dbConfigured
      ? await listSavedIndicators(req.user!.id)
      : await devListSavedIndicators(req.user!.id);
    res.json({ indicators });
  } catch (err) {
    next(err);
  }
});

indicatorRouter.post('/', validateBody(savedIndicatorSchema), async (req, res, next) => {
  try {
    const payload = res.locals.validatedBody as z.infer<typeof savedIndicatorSchema>;
    const indicator = env.dbConfigured
      ? await createSavedIndicator(req.user!.id, payload)
      : await devCreateSavedIndicator(req.user!.id, payload);
    res.status(201).json({ indicator });
  } catch (err) {
    next(err);
  }
});

indicatorRouter.put('/:id', validateBody(savedIndicatorSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!UUID_RE.test(id)) {
      next(new AppError('Saved indicator not found.', 404));
      return;
    }
    const payload = res.locals.validatedBody as z.infer<typeof savedIndicatorSchema>;
    const indicator = env.dbConfigured
      ? await updateSavedIndicator(req.user!.id, id, payload)
      : await devUpdateSavedIndicator(req.user!.id, id, payload);
    if (!indicator) {
      next(new AppError('Saved indicator not found.', 404));
      return;
    }
    res.json({ indicator });
  } catch (err) {
    next(err);
  }
});

indicatorRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!UUID_RE.test(id)) {
      next(new AppError('Saved indicator not found.', 404));
      return;
    }
    const deleted = env.dbConfigured
      ? await deleteSavedIndicator(req.user!.id, id)
      : await devDeleteSavedIndicator(req.user!.id, id);
    if (!deleted) {
      next(new AppError('Saved indicator not found.', 404));
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
