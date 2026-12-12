import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import type { PriceQuote, ServerWsMessage } from '@candlex/shared';
import { createApp } from '../src/app.js';
import { clearHistoricalCache } from '../src/oanda/historicalService.js';
import { clearInstrumentCache } from '../src/oanda/instrumentService.js';
import { getBatchWatchlistQuotes } from '../src/oanda/quotesService.js';
import { setupWebSocketServer, type WsServerController } from '../src/ws/wsServer.js';

describe('Phase 4 Batch Quotes & Watchlist WS Streaming', () => {
  let server: http.Server;
  let wsController: WsServerController;
  let baseUrl = '';
  let wsUrl = '';

  before(async () => {
    clearInstrumentCache();
    clearHistoricalCache();

    const app = createApp({
      getLiveQuote: (instrument) => wsController.hub.getLatestQuote(instrument),
    });
    server = http.createServer(app);
    wsController = setupWebSocketServer(server);

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind Phase 4 test port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
  });

  after(async () => {
    await wsController.close();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /api/market/quotes returns normalized quotes for Watchlist & Redlist symbols', async () => {
    const res = await fetch(`${baseUrl}/api/market/quotes?instruments=EUR_USD,NASDAQ,XAU_USD`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      source: string;
      quotes: Array<{
        instrument: string;
        price: number;
        prevClose: number;
        change: number;
        changePercent: number;
      }>;
    };

    assert.equal(body.source, 'mock');
    assert.equal(body.quotes.length, 3);
    assert.equal(body.quotes[0].instrument, 'EUR_USD');
    assert.equal(body.quotes[1].instrument, 'NAS100_USD');
    assert.equal(body.quotes[2].instrument, 'XAU_USD');
    for (const q of body.quotes) {
      assert.ok(Number.isFinite(q.price));
      assert.ok(Number.isFinite(q.prevClose));
      assert.ok(Number.isFinite(q.change));
      assert.ok(Number.isFinite(q.changePercent));
    }
  });

  it('overlays live streamed quote onto daily prevClose baseline', async () => {
    const fakeLive: PriceQuote = {
      instrument: 'EUR_USD',
      bid: 1.2,
      ask: 1.2002,
      mid: 1.2001,
      spread: 0.0002,
      time: '2026-12-01T14:00:00.000Z',
    };
    const res = await getBatchWatchlistQuotes(['EUR_USD'], (id) =>
      id === 'EUR_USD' ? fakeLive : undefined,
    );
    assert.equal(res.quotes.length, 1);
    assert.equal(res.quotes[0].price, 1.2001);
    assert.equal(res.quotes[0].bid, 1.2);
    assert.equal(res.quotes[0].ask, 1.2002);
    assert.ok(
      Math.abs(res.quotes[0].change - (1.2001 - res.quotes[0].prevClose)) < 1e-9,
    );
  });

  it('GET /api/market/quotes rejects invalid query params', async () => {
    const res = await fetch(`${baseUrl}/api/market/quotes?instruments=BAD$SYM`);
    assert.equal(res.status, 400);
  });

  it('broadcasts live tick updates for subscribe_quotes Watchlist symbols', async () => {
    const ws = new WebSocket(wsUrl);
    const received: ServerWsMessage[] = [];

    ws.on('message', (data) => {
      received.push(JSON.parse(data.toString()) as ServerWsMessage);
    });

    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });

    ws.send(
      JSON.stringify({
        type: 'subscribe_quotes',
        instruments: ['EUR_USD', 'XAU_USD'],
      }),
    );
    await new Promise((r) => setTimeout(r, 40));

    // Simulate incoming OANDA tick via hub's stream callback helper
    const quote: PriceQuote = {
      instrument: 'XAU_USD',
      bid: 2650.1,
      ask: 2650.5,
      mid: 2650.3,
      spread: 0.4,
      time: new Date().toISOString(),
    };
    // Exercise streamManager callback bound in hub
    (
      wsController.hub.streamManager as unknown as {
        onTick: (e: { quote: PriceQuote; tickUnixSec: number }) => void;
      }
    ).onTick({
      quote,
      tickUnixSec: Math.floor(Date.now() / 1000),
    });

    await new Promise((r) => setTimeout(r, 40));
    const tickMsg = received.find(
      (m) => m.type === 'tick' && m.quote.instrument === 'XAU_USD',
    );
    assert.ok(tickMsg && tickMsg.type === 'tick');
    assert.equal(tickMsg.quote.mid, 2650.3);

    ws.close();
  });
});
