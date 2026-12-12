import { Router } from 'express';
import { z } from 'zod';
import { isValidTimeframe, normalizeInstrumentId, type Timeframe } from '@candlex/shared';
import { AppError } from '../middleware/errorHandler.js';
import { validateQuery } from '../middleware/validate.js';
import { getHistoricalCandles } from '../oanda/historicalService.js';
import { getAvailableInstruments } from '../oanda/instrumentService.js';
import { getBatchWatchlistQuotes, type LiveQuoteLookup } from '../oanda/quotesService.js';

const instrumentsQuerySchema = z.object({
  refresh: z.enum(['true', 'false']).optional(),
});

const candlesQuerySchema = z
  .object({
    instrument: z
      .string()
      .trim()
      .min(3)
      .max(24)
      .regex(/^[A-Za-z0-9_/]+$/, 'Instrument must contain only letters, digits, underscores, or slashes'),
    timeframe: z.string().refine(isValidTimeframe, 'Unsupported timeframe'),
    count: z.coerce.number().int().min(1).max(5000).optional(),
    to: z.coerce.number().int().positive().optional(),
    from: z.coerce.number().int().positive().optional(),
  })
  .refine((val) => !(val.from !== undefined && val.to !== undefined), {
    message: 'Specify either "from" or "to", not both',
  });

const quotesQuerySchema = z.object({
  instruments: z
    .string()
    .trim()
    .min(3)
    .max(1000)
    .regex(/^[A-Za-z0-9_/,]+$/, 'Instruments list contains invalid characters'),
});

export function createMarketRouter(getLiveQuote?: LiveQuoteLookup) {
  const marketRouter = Router();

  marketRouter.get('/instruments', validateQuery(instrumentsQuerySchema), async (_req, res, next) => {
    try {
      const query = res.locals.validatedQuery as z.infer<typeof instrumentsQuerySchema>;
      const payload = await getAvailableInstruments(query.refresh === 'true');
      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  marketRouter.get('/candles', validateQuery(candlesQuerySchema), async (_req, res, next) => {
    try {
      const query = res.locals.validatedQuery as z.infer<typeof candlesQuerySchema>;
      const normalized = normalizeInstrumentId(query.instrument);

      const catalog = await getAvailableInstruments();
      const isAvailable = catalog.instruments.some((inst) => inst.id === normalized);
      if (!isAvailable) {
        throw new AppError(
          `Instrument "${normalized}" is not available on the current account catalog`,
          400,
        );
      }

      const payload = await getHistoricalCandles({
        instrument: normalized,
        timeframe: query.timeframe as Timeframe,
        count: query.count,
        to: query.to,
        from: query.from,
      });

      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  marketRouter.get('/quotes', validateQuery(quotesQuerySchema), async (_req, res, next) => {
    try {
      const query = res.locals.validatedQuery as z.infer<typeof quotesQuerySchema>;
      const list = query.instruments
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (list.length === 0) {
        throw new AppError('At least one instrument must be provided', 400);
      }

      const payload = await getBatchWatchlistQuotes(list, getLiveQuote);
      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  return marketRouter;
}
