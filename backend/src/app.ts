import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { marketRateLimiter, userApiRateLimiter } from './middleware/rateLimiter.js';
import type { LiveQuoteLookup } from './oanda/quotesService.js';
import { authRouter } from './routes/authRoutes.js';
import { healthRouter } from './routes/healthRoutes.js';
import { indicatorRouter } from './routes/indicatorRoutes.js';
import { layoutRouter } from './routes/layoutRoutes.js';
import { createMarketRouter } from './routes/marketRoutes.js';
import { settingsRouter } from './routes/settingsRoutes.js';
import { watchlistRouter } from './routes/watchlistRoutes.js';

export interface AppDependencies {
  getLiveQuote?: LiveQuoteLookup;
}

export function createApp(deps?: AppDependencies) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (env.NODE_ENV !== 'production' || !origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.trim().replace(/\/+$/, '');
        callback(null, env.allowedOrigins.includes(normalized));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.debug('HTTP request', {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.get('/', (_req, res) => {
    res.json({
      service: 'candlex-backend',
      status: 'ok',
      health: '/api/health',
    });
  });

  app.use('/api/health', healthRouter);
  app.use('/api/market', marketRateLimiter, createMarketRouter(deps?.getLiveQuote));
  app.use('/api/auth', authRouter);
  app.use('/api/settings', userApiRateLimiter, settingsRouter);
  app.use('/api/watchlists', userApiRateLimiter, watchlistRouter);
  app.use('/api/indicators', userApiRateLimiter, indicatorRouter);
  app.use('/api/layouts', userApiRateLimiter, layoutRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
