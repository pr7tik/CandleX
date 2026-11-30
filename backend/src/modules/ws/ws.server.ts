import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { z } from 'zod';
import { TIMEFRAMES, type Timeframe } from '@charting/shared';
import { logger } from '../../config/logger.js';
import { wsHub } from './ws.hub.js';

const timeframeEnum = z.enum(
  TIMEFRAMES.map((t) => t.id) as [Timeframe, ...Timeframe[]],
);

const clientMsgSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('subscribe_ticks'),
    instruments: z.array(z.string().regex(/^[A-Z0-9_]{3,20}$/)).max(50),
  }),
  z.object({
    type: z.literal('subscribe_candle'),
    instrument: z.string().regex(/^[A-Z0-9_]{3,20}$/),
    timeframe: timeframeEnum,
  }),
  z.object({
    type: z.literal('unsubscribe_candle'),
    instrument: z.string().regex(/^[A-Z0-9_]{3,20}$/),
    timeframe: timeframeEnum,
  }),
  z.object({
    type: z.literal('ping'),
  }),
]);

export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    wsHub.registerClient(ws);

    ws.on('message', (raw) => {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(raw.toString());
      } catch {
        wsHub.send(ws, { type: 'error', message: 'Invalid JSON payload' });
        return;
      }

      const result = clientMsgSchema.safeParse(parsedJson);
      if (!result.success) {
        wsHub.send(ws, { type: 'error', message: 'Invalid WebSocket message format' });
        return;
      }

      const msg = result.data;
      switch (msg.type) {
        case 'subscribe_ticks':
          wsHub.setTickSubscriptions(ws, msg.instruments);
          break;
        case 'subscribe_candle':
          wsHub.subscribeCandle(ws, msg.instrument, msg.timeframe);
          break;
        case 'unsubscribe_candle':
          wsHub.unsubscribeCandle(ws, msg.instrument, msg.timeframe);
          break;
        case 'ping':
          wsHub.send(ws, { type: 'pong' });
          break;
      }
    });

    ws.on('close', () => {
      wsHub.unregisterClient(ws);
    });

    ws.on('error', (err) => {
      logger.warn({ err }, 'WebSocket client error');
      wsHub.unregisterClient(ws);
    });
  });

  logger.info('WebSocket server attached at /ws');
  return wss;
}