import http from 'node:http';
import { createApp } from './app.js';
import { dataSourceMode, env, oandaConfigured } from './config/env.js';
import { logger } from './config/logger.js';
import { oandaStream } from './modules/oanda/oanda.stream.js';
import { attachWebSocketServer } from './modules/ws/ws.server.js';

const app = createApp();
const server = http.createServer(app);
const wss = attachWebSocketServer(server);

server.listen(env.port, () => {
  logger.info(
    {
      port: env.port,
      mode: dataSourceMode,
      oandaEnv: env.oandaEnv,
      oandaConfigured,
    },
    'Backend API & WebSocket server listening',
  );
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Shutting down server...');
  oandaStream.stop();
  wss.close();
  server.close(() => {
    logger.info('HTTP & WS servers closed');
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));