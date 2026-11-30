import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { HealthResponse } from '@charting/shared';
import { dataSourceMode, env, oandaConfigured } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { marketRouter } from './modules/market/market.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 180,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.get('/api/health', (_req, res: express.Response<HealthResponse>) => {
    res.json({
      status: 'ok',
      mode: dataSourceMode,
      oandaConfigured,
      timestamp: Date.now(),
    });
  });

  app.use('/api', marketRouter);

  app.use(errorHandler);
  return app;
}