import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { HealthResponse } from '@charting/shared';
import { dataSourceMode, env, oandaConfigured } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { marketRouter } from './modules/market/market.routes.js';
import { oandaClient } from './modules/oanda/oanda.client.js';

export function createApp() {
  const app = express();

  const allowedOrigins = new Set(env.corsOrigins);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (env.corsAllowAll || allowedOrigins.has(normalizedOrigin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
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

  app.get('/api/health/oanda', async (req, res) => {
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const diagnostic = await oandaClient.diagnoseConnection(refresh);
    res.json(diagnostic);
  });

  app.use('/api', marketRouter);

  app.use(errorHandler);
  return app;
}