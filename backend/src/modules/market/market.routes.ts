import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  TIMEFRAMES,
  type CandlesResponse,
  type InstrumentsResponse,
  type Timeframe,
} from '@charting/shared';
import { dataSourceMode } from '../../config/env.js';
import { validateQuery } from '../../middleware/validate.js';
import { instrumentsService } from './instruments.service.js';
import { candlesService } from './candles.service.js';

const timeframeEnum = z.enum(
  TIMEFRAMES.map((t) => t.id) as [Timeframe, ...Timeframe[]],
);

const candlesQuerySchema = z.object({
  instrument: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_]{3,20}$/, 'Invalid OANDA instrument format'),
  timeframe: timeframeEnum.default('1h'),
  count: z.coerce.number().int().min(10).max(5000).default(500),
  to: z.coerce.number().int().positive().optional(),
});

export const marketRouter = Router();

marketRouter.get(
  '/instruments',
  async (_req: Request, res: Response<InstrumentsResponse>) => {
    const { instruments, fetchedAt } =
      await instrumentsService.getAvailableInstruments();
    res.json({
      instruments,
      mode: dataSourceMode,
      fetchedAt,
    });
  },
);

marketRouter.get(
  '/candles',
  validateQuery(candlesQuerySchema),
  async (_req: Request, res: Response<CandlesResponse>) => {
    const { instrument, timeframe, count, to } = res.locals.query as z.infer<
      typeof candlesQuerySchema
    >;

    const candles = await candlesService.getHistoricalCandles(
      instrument,
      timeframe,
      count,
      to,
    );

    res.json({
      instrument,
      timeframe,
      candles,
      mode: dataSourceMode,
    });
  },
);