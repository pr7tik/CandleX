import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { runMigrations } from './db/migrate.js';
import { closePool } from './db/pool.js';
import { setupWebSocketServer, type WsServerController } from './ws/wsServer.js';

let wsController: WsServerController | null = null;

const app = createApp({
  getLiveQuote: (instrument) => wsController?.hub.getLatestQuote(instrument),
});
const server = http.createServer(app);
wsController = setupWebSocketServer(server);

async function start(): Promise<void> {
  if (env.dbConfigured) {
    try {
      await runMigrations();
    } catch (err) {
      logger.error('Failed to run startup database migrations', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  server.listen(env.PORT, () => {
    logger.info('CandleX backend listening', {
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
      oandaEnv: env.OANDA_ENV,
      oandaConfigured: env.oandaConfigured,
      dbConfigured: env.dbConfigured,
    });
  });
}

void start();

function shutdown(signal: string): void {
  logger.info('Received shutdown signal', { signal });
  const closeWs = wsController ? wsController.close() : Promise.resolve();
  void closeWs
    .finally(() => closePool())
    .finally(() => {
      server.close((err) => {
        if (err) {
          logger.error('Error during HTTP server shutdown', { message: err.message });
          process.exit(1);
        }
        process.exit(0);
      });
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
