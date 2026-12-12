import { Router } from 'express';
import type { HealthResponse } from '@candlex/shared';
import { env } from '../config/env.js';
import { checkDatabaseConnection } from '../db/pool.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const dbConnected = await checkDatabaseConnection();
  const payload: HealthResponse = {
    status: 'ok',
    service: 'candlex-backend',
    phase: 7,
    oandaConfigured: env.oandaConfigured,
    oandaEnv: env.OANDA_ENV,
    dbConfigured: env.dbConfigured,
    dbConnected,
    timestamp: new Date().toISOString(),
  };

  res.json(payload);
});
