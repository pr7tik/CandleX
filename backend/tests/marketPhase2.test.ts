import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { clearHistoricalCache, getHistoricalCandles } from '../src/oanda/historicalService.js';
import { clearInstrumentCache, getAvailableInstruments } from '../src/oanda/instrumentService.js';

let server: http.Server;
let baseUrl = '';

describe('Phase 2 Market API & OANDA Services', () => {
  before(async () => {
    clearInstrumentCache();
    clearHistoricalCache();
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral test port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /api/health reports current phase', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string; phase: number; oandaEnv: string };
    assert.equal(body.status, 'ok');
    assert.equal(body.phase, 7);
    assert.equal(body.oandaEnv, 'practice');
  });

  it('GET /api/market/instruments returns mock catalog when OANDA credentials are unset', async () => {
    const res = await fetch(`${baseUrl}/api/market/instruments`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      source: string;
      instruments: Array<{ id: string }>;
    };
    assert.equal(body.source, 'mock');
    assert.ok(body.instruments.some((i) => i.id === 'EUR_USD'));
    assert.ok(body.instruments.some((i) => i.id === 'XAU_USD'));
    assert.ok(body.instruments.some((i) => i.id === 'NAS100_USD'));
    assert.ok(body.instruments.some((i) => i.id === 'SPX500_USD'));
  });

  it('GET /api/market/candles validates params, normalizes aliases, and caches results', async () => {
    const first = await fetch(`${baseUrl}/api/market/candles?instrument=NASDAQ&timeframe=15m&count=40`);
    assert.equal(first.status, 200);
    const body1 = (await first.json()) as {
      instrument: string;
      granularity: string;
      cached: boolean;
      source: string;
      candles: Array<{ time: number }>;
    };
    assert.equal(body1.instrument, 'NAS100_USD');
    assert.equal(body1.granularity, 'M15');
    assert.equal(body1.cached, false);
    assert.equal(body1.source, 'mock');
    assert.equal(body1.candles.length, 40);
    for (let i = 1; i < body1.candles.length; i += 1) {
      assert.ok(body1.candles[i].time > body1.candles[i - 1].time);
    }

    const second = await fetch(`${baseUrl}/api/market/candles?instrument=NAS100_USD&timeframe=15m&count=40`);
    assert.equal(second.status, 200);
    const body2 = (await second.json()) as { cached: boolean };
    assert.equal(body2.cached, true);
  });

  it('GET /api/market/candles rejects unsupported timeframe or unknown instrument', async () => {
    const badTf = await fetch(`${baseUrl}/api/market/candles?instrument=EUR_USD&timeframe=2h`);
    assert.equal(badTf.status, 400);

    const badInst = await fetch(`${baseUrl}/api/market/candles?instrument=UNKNOWN_PAIR&timeframe=1h`);
    assert.equal(badInst.status, 400);

    const bothFromAndTo = await fetch(
      `${baseUrl}/api/market/candles?instrument=EUR_USD&timeframe=5m&from=1700000000&to=1700010000`,
    );
    assert.equal(bothFromAndTo.status, 400);
  });

  it('GET /api/market/candles supports anchored "from" timestamp queries for lower-timeframe replay', async () => {
    const fromSec = Math.floor(Date.now() / 1000) - 3600 * 48;
    const res = await fetch(
      `${baseUrl}/api/market/candles?instrument=XAU_USD&timeframe=5m&count=20&from=${fromSec}`,
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      candles: Array<{ time: number }>;
    };
    assert.equal(body.candles.length, 20);
    assert.ok(body.candles[0].time >= fromSec);
    for (let i = 1; i < body.candles.length; i += 1) {
      assert.equal(body.candles[i].time - body.candles[i - 1].time, 300);
    }
  });

  it('parses OANDA v20 instruments and MBA candles accurately when configured', async () => {
    const originalFetch = globalThis.fetch;
    const mutableEnv = env as {
      oandaConfigured: boolean;
      OANDA_API_TOKEN: string;
      OANDA_ACCOUNT_ID: string;
      OANDA_ENV: 'practice' | 'live';
    };
    const prevConfigured = mutableEnv.oandaConfigured;
    const prevToken = mutableEnv.OANDA_API_TOKEN;
    const prevAccount = mutableEnv.OANDA_ACCOUNT_ID;

    try {
      mutableEnv.oandaConfigured = true;
      mutableEnv.OANDA_API_TOKEN = 'test-token-not-real';
      mutableEnv.OANDA_ACCOUNT_ID = '101-001-000000-001';
      clearInstrumentCache();
      clearHistoricalCache();

      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const headers = init?.headers as Record<string, string> | undefined;
        assert.equal(headers?.Authorization, 'Bearer test-token-not-real');
        assert.equal(headers?.['Accept-Datetime-Format'], 'UNIX');

        if (url.includes('/instruments/EUR_USD/candles')) {
          return new Response(
            JSON.stringify({
              instrument: 'EUR_USD',
              granularity: 'H1',
              candles: [
                {
                  time: '1700003600.000000000',
                  volume: 210,
                  complete: false,
                  mid: { o: '1.08400', h: '1.08500', l: '1.08350', c: '1.08460' },
                  bid: { o: '1.08390', h: '1.08490', l: '1.08340', c: '1.08450' },
                  ask: { o: '1.08410', h: '1.08510', l: '1.08360', c: '1.08470' },
                },
                {
                  time: '1700000000.000000000',
                  volume: 120,
                  complete: true,
                  mid: { o: '1.08300', h: '1.08420', l: '1.08280', c: '1.08400' },
                  bid: { o: '1.08290', h: '1.08410', l: '1.08270', c: '1.08390' },
                  ask: { o: '1.08310', h: '1.08430', l: '1.08290', c: '1.08410' },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.includes('/accounts/101-001-000000-001/instruments')) {
          return new Response(
            JSON.stringify({
              instruments: [
                {
                  name: 'EUR_USD',
                  type: 'CURRENCY',
                  displayName: 'EUR/USD',
                  pipLocation: -4,
                  displayPrecision: 5,
                },
                {
                  name: 'XAU_USD',
                  type: 'METAL',
                  displayName: 'Gold',
                  pipLocation: -2,
                  displayPrecision: 2,
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response('Not found', { status: 404 });
      }) as typeof fetch;

      const instrumentsRes = await getAvailableInstruments(true);
      assert.equal(instrumentsRes.source, 'oanda-practice');
      assert.equal(instrumentsRes.instruments.length, 2);
      assert.equal(instrumentsRes.instruments[1].category, 'metals');

      const candlesRes = await getHistoricalCandles({
        instrument: 'EUR/USD',
        timeframe: '1h',
        count: 2,
      });
      assert.equal(candlesRes.source, 'oanda-practice');
      assert.equal(candlesRes.candles.length, 2);
      // Sorted ascending even if returned out of order
      assert.equal(candlesRes.candles[0].time, 1700000000);
      assert.equal(candlesRes.candles[1].time, 1700003600);
      assert.equal(candlesRes.candles[1].volume, 210);
      assert.ok(candlesRes.latestQuote);
      assert.equal(candlesRes.latestQuote.bid, 1.0845);
      assert.equal(candlesRes.latestQuote.ask, 1.0847);
    } finally {
      globalThis.fetch = originalFetch;
      mutableEnv.oandaConfigured = prevConfigured;
      mutableEnv.OANDA_API_TOKEN = prevToken;
      mutableEnv.OANDA_ACCOUNT_ID = prevAccount;
      clearInstrumentCache();
      clearHistoricalCache();
    }
  });
});
