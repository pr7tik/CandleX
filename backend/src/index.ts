import http from 'node:http';
import { createApp } from './app.js';
import {
  dataSourceMode,
  env,
  oandaConfigured,
  oandaTokenSource,
} from './config/env.js';
import { logger } from './config/logger.js';
import { oandaClient } from './modules/oanda/oanda.client.js';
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
      corsOrigins: env.corsOrigins,
      oandaEnv: env.oandaEnv,
      oandaConfigured,
      oandaTokenSource,
    },
    'Backend API & WebSocket server listening',
  );

  if (oandaTokenSource === 'OANDA_API_KEY') {
    logger.warn(
      'Loaded OANDA credentials from OANDA_API_KEY fallback; prefer OANDA_API_TOKEN',
    );
  }

  if (oandaConfigured) {
    void oandaClient.diagnoseConnection(true).then((diagnostic) => {
      if (diagnostic.status === 'VALID') {
        logger.info(
          {
            oandaEnv: diagnostic.configuredEnv,
            restBaseUrl: diagnostic.restBaseUrl,
            diagnosticStatus: diagnostic.status,
          },
          diagnostic.message,
        );
      } else {
        logger.error(
          {
            oandaEnv: diagnostic.configuredEnv,
            restBaseUrl: diagnostic.restBaseUrl,
            diagnosticStatus: diagnostic.status,
            configuredEnvHttpStatus: diagnostic.configuredEnvHttpStatus,
            alternateEnvHttpStatus: diagnostic.alternateEnvHttpStatus,
            oandaErrorMessage: diagnostic.oandaErrorMessage,
            tokenFormatOk: diagnostic.tokenFormatOk,
            accountIdFormatOk: diagnostic.accountIdFormatOk,
          },
          diagnostic.message,
        );
      }
    });
  }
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