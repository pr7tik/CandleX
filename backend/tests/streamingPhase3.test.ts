import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import type { ServerWsMessage } from '@candlex/shared';
import { createApp } from '../src/app.js';
import { CandleAggregator } from '../src/oanda/candleAggregator.js';
import { parseOandaStreamLine } from '../src/oanda/pricingStream.js';
import { setupWebSocketServer, type WsServerController } from '../src/ws/wsServer.js';

describe('Phase 3 Streaming, Aggregation & WebSocket Server', () => {
  it('parses OANDA PRICE and HEARTBEAT lines accurately', () => {
    const hb = parseOandaStreamLine(JSON.stringify({ type: 'HEARTBEAT', time: '1700000005.000000000' }));
    assert.equal(hb, 'heartbeat');

    const tick = parseOandaStreamLine(
      JSON.stringify({
        type: 'PRICE',
        instrument: 'EUR_USD',
        time: '2026-03-30T12:34:56.789000000Z',
        tradeable: true,
        bids: [{ price: '1.08400', liquidity: 1000000 }],
        asks: [{ price: '1.08420', liquidity: 1000000 }],
      }),
    );

    assert.ok(tick && tick !== 'heartbeat');
    assert.equal(tick.quote.instrument, 'EUR_USD');
    assert.equal(tick.quote.bid, 1.084);
    assert.equal(tick.quote.ask, 1.0842);
    assert.equal(tick.quote.tradeable, true);
    assert.ok(Math.abs(tick.quote.mid - 1.0841) < 1e-9);
    assert.ok(Math.abs(tick.quote.spread - 0.0002) < 1e-9);

    const closedTick = parseOandaStreamLine(
      JSON.stringify({
        type: 'PRICE',
        instrument: 'XAU_USD',
        time: '2026-12-11T21:59:05.000000000Z',
        tradeable: false,
        bids: [{ price: '4470.10', liquidity: 100 }],
        asks: [{ price: '4470.90', liquidity: 100 }],
      }),
    );
    assert.ok(closedTick && closedTick !== 'heartbeat');
    assert.equal(closedTick.quote.tradeable, false);
  });

  it('aggregates provisional ticks, prevents stale duplicates, and rolls over on timeframe boundary', () => {
    const updates: Array<{ time: number; open: number; high: number; low: number; close: number; volume: number }> = [];
    const closed: number[] = [];

    const aggregator = new CandleAggregator({
      onCandleUpdate: (e) => updates.push(e.candle),
      onBarClosed: (e) => closed.push(e.closedBarTime),
    });

    aggregator.activateSeries('EUR_USD', '1m');
    // Seed forming candle at 1700000040 (bucket 1700000040 for 1m: Wait -> 1700000040 / 60 = 28333334.0)
    const bar1 = 1700000040;
    aggregator.seedFromHistory('EUR_USD', '1m', {
      time: bar1,
      open: 1.084,
      high: 1.0842,
      low: 1.0839,
      close: 1.0841,
      volume: 10,
      complete: false,
    });

    // Stale tick from previous minute must be ignored
    aggregator.applyTick(
      { instrument: 'EUR_USD', bid: 1.08, ask: 1.0802, mid: 1.0801, spread: 0.0002, time: '' },
      bar1 - 15,
    );
    assert.equal(updates.length, 0);

    // Tick inside same minute updates forming candle
    aggregator.applyTick(
      { instrument: 'EUR_USD', bid: 1.0844, ask: 1.0846, mid: 1.0845, spread: 0.0002, time: '' },
      bar1 + 25,
    );
    assert.equal(updates.length, 1);
    assert.equal(updates[0].time, bar1);
    assert.equal(updates[0].open, 1.084);
    assert.equal(updates[0].high, 1.0845);
    assert.equal(updates[0].close, 1.0845);
    assert.equal(updates[0].volume, 11);

    // Tick in next minute rolls over and emits barClosed for bar1
    const bar2 = bar1 + 60;
    aggregator.applyTick(
      { instrument: 'EUR_USD', bid: 1.0847, ask: 1.0849, mid: 1.0848, spread: 0.0002, time: '' },
      bar2 + 2,
    );
    assert.deepEqual(closed, [bar1]);
    assert.equal(updates.length, 2);
    assert.equal(updates[1].time, bar2);
    assert.equal(updates[1].open, 1.0848);
    assert.equal(updates[1].volume, 1);
  });

  it('keeps 1D and 4h live ticks anchored to OANDA 22:00 UTC rollover without creating fake 00:00 UTC bars', () => {
    const updates: Array<{ timeframe: string; time: number; open: number; close: number; volume: number }> = [];
    const closed: number[] = [];

    const aggregator = new CandleAggregator({
      onCandleUpdate: (e) => updates.push({ timeframe: e.timeframe, ...e.candle }),
      onBarClosed: (e) => closed.push(e.closedBarTime),
    });

    const dailyStart = Math.floor(Date.UTC(2026, 11, 6, 22, 0, 0) / 1000); // 2026-12-06T22:00:00Z
    aggregator.activateSeries('XAU_USD', '1D');
    aggregator.seedFromHistory('XAU_USD', '1D', {
      time: dailyStart,
      open: 3785.665,
      high: 3790.0,
      low: 3760.0,
      close: 3764.02,
      volume: 12000,
      complete: false,
    });

    // Tick next calendar day at 19:34 UTC (still inside the 22:00 UTC -> 22:00 UTC daily bar)
    const tickInsideDay = Math.floor(Date.UTC(2026, 11, 7, 19, 34, 0) / 1000);
    aggregator.applyTick(
      { instrument: 'XAU_USD', bid: 3765.0, ask: 3765.4, mid: 3765.2, spread: 0.4, time: '' },
      tickInsideDay,
    );

    assert.equal(closed.length, 0);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].time, dailyStart);
    assert.equal(updates[0].open, 3785.665);
    assert.equal(updates[0].close, 3765.2);
    assert.equal(updates[0].volume, 12001);

    // Tick after next 22:00 UTC rollover closes dailyStart and starts next 22:00 UTC bar
    const nextDailyStart = dailyStart + 86400;
    aggregator.applyTick(
      { instrument: 'XAU_USD', bid: 3766.0, ask: 3766.4, mid: 3766.2, spread: 0.4, time: '' },
      nextDailyStart + 5,
    );
    assert.deepEqual(closed, [dailyStart]);
    assert.equal(updates.length, 2);
    assert.equal(updates[1].time, nextDailyStart);
  });

  describe('WebSocket Server & SubscriptionHub integration', () => {
    let server: http.Server;
    let wsController: WsServerController;
    let wsUrl = '';

    before(async () => {
      const app = createApp();
      server = http.createServer(app);
      wsController = setupWebSocketServer(server);
      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve());
      });
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        throw new Error('Failed to bind WS test port');
      }
      wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
    });

    after(async () => {
      await wsController.close();
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    });

    it('accepts client connection, validates messages, and broadcasts chart updates', async () => {
      const ws = new WebSocket(wsUrl);
      const received: ServerWsMessage[] = [];

      ws.on('message', (data) => {
        received.push(JSON.parse(data.toString()) as ServerWsMessage);
      });

      await new Promise<void>((resolve, reject) => {
        ws.on('open', () => resolve());
        ws.on('error', reject);
      });

      // Wait briefly for initial stream_status
      await new Promise((r) => setTimeout(r, 40));
      assert.ok(received.some((m) => m.type === 'stream_status' && m.status === 'unconfigured'));

      // Ping/pong
      ws.send(JSON.stringify({ type: 'ping' }));
      await new Promise((r) => setTimeout(r, 30));
      assert.ok(received.some((m) => m.type === 'pong'));

      // Subscribe chart
      ws.send(JSON.stringify({ type: 'subscribe_chart', instrument: 'EUR_USD', timeframe: '1m' }));
      await new Promise((r) => setTimeout(r, 60));

      // Inject aggregated tick through the hub's aggregator
      wsController.hub.aggregator.applyTick(
        {
          instrument: 'EUR_USD',
          bid: 1.085,
          ask: 1.0852,
          mid: 1.0851,
          spread: 0.0002,
          time: new Date().toISOString(),
        },
        Math.floor(Date.now() / 1000),
      );

      await new Promise((r) => setTimeout(r, 40));
      const updateMsg = received.find(
        (m) => m.type === 'candle_update' && m.instrument === 'EUR_USD' && m.timeframe === '1m',
      );
      assert.ok(updateMsg && updateMsg.type === 'candle_update');
      assert.equal(updateMsg.candle.close, 1.0851);

      ws.close();
    });
  });
});
