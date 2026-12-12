import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { isValidTimeframe, type ServerWsMessage, type Timeframe } from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { MarketSubscriptionHub } from './subscriptionHub.js';

const clientWsMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('subscribe_chart'),
    instrument: z.string().trim().min(3).max(24),
    timeframe: z.string().refine(isValidTimeframe, 'Unsupported timeframe'),
    lastBarTime: z.number().int().positive().optional(),
  }),
  z.object({
    type: z.literal('unsubscribe_chart'),
  }),
  z.object({
    type: z.literal('subscribe_quotes'),
    instruments: z.array(z.string().trim().min(3).max(24)).max(50),
  }),
  z.object({
    type: z.literal('ping'),
  }),
]);

interface TrackedSocket extends WebSocket {
  isAlive?: boolean;
  clientId?: string;
  msgWindowStart?: number;
  msgCount?: number;
}

const HEARTBEAT_INTERVAL_MS = 25_000;
const RATE_WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 60;

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // Non-browser tools / same-host upgrade without Origin header
  const normalized = origin.trim().replace(/\/+$/, '');
  if (env.allowedOrigins.includes(normalized)) return true;
  if (env.NODE_ENV !== 'production') {
    return (
      normalized.startsWith('http://localhost:') ||
      normalized.startsWith('http://127.0.0.1:')
    );
  }
  return false;
}

function sendJson(ws: WebSocket, payload: ServerWsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export interface WsServerController {
  hub: MarketSubscriptionHub;
  close: () => Promise<void>;
}

export function setupWebSocketServer(httpServer: http.Server): WsServerController {
  const hub = new MarketSubscriptionHub();
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 32 * 1024,
  });

  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = req.url ? new URL(req.url, 'http://localhost').pathname : '';
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }

    if (!isAllowedOrigin(req.headers.origin)) {
      logger.warn('Rejected WebSocket connection from disallowed origin', {
        origin: req.headers.origin,
      });
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (socket: TrackedSocket) => {
    const clientId = crypto.randomUUID();
    socket.clientId = clientId;
    socket.isAlive = true;
    socket.msgWindowStart = Date.now();
    socket.msgCount = 0;

    hub.registerClient({
      id: clientId,
      send: (msg) => sendJson(socket, msg),
    });

    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.on('message', (rawData) => {
      const now = Date.now();
      if (!socket.msgWindowStart || now - socket.msgWindowStart > RATE_WINDOW_MS) {
        socket.msgWindowStart = now;
        socket.msgCount = 0;
      }
      socket.msgCount = (socket.msgCount ?? 0) + 1;
      if (socket.msgCount > MAX_MESSAGES_PER_WINDOW) {
        sendJson(socket, { type: 'error', message: 'WebSocket message rate limit exceeded' });
        return;
      }

      let decoded: unknown;
      try {
        decoded = JSON.parse(rawData.toString());
      } catch {
        sendJson(socket, { type: 'error', message: 'Invalid JSON WebSocket payload' });
        return;
      }

      const parsed = clientWsMessageSchema.safeParse(decoded);
      if (!parsed.success) {
        sendJson(socket, { type: 'error', message: 'Invalid WebSocket message format' });
        return;
      }

      const msg = parsed.data;
      switch (msg.type) {
        case 'ping':
          sendJson(socket, { type: 'pong' });
          break;
        case 'subscribe_chart':
          void hub.subscribeChart(clientId, msg.instrument, msg.timeframe as Timeframe);
          break;
        case 'unsubscribe_chart':
          hub.unsubscribeChart(clientId);
          break;
        case 'subscribe_quotes':
          hub.subscribeQuotes(clientId, msg.instruments);
          break;
      }
    });

    socket.on('close', () => {
      hub.unregisterClient(clientId);
    });

    socket.on('error', (err) => {
      logger.warn('WebSocket client socket error', {
        clientId,
        message: err.message,
      });
      hub.unregisterClient(clientId);
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      const tracked = client as TrackedSocket;
      if (tracked.isAlive === false) {
        if (tracked.clientId) {
          hub.unregisterClient(tracked.clientId);
        }
        tracked.terminate();
        continue;
      }
      tracked.isAlive = false;
      tracked.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatInterval.unref();

  return {
    hub,
    close: async () => {
      clearInterval(heartbeatInterval);
      hub.dispose();
      for (const client of wss.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => {
        wss.close(() => resolve());
      });
    },
  };
}
