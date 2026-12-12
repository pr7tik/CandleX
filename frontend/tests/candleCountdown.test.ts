import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARK_CHART_SETTINGS, isMarketClosed, isWeekendMarketClosed } from '@candlex/shared';
import {
  CandleCountdownPrimitive,
  computeCandleCloseRemainingSec,
  formatCandleCountdown,
} from '../src/chart/primitives/CandleCountdownPrimitive';

describe('Candle Close Countdown', () => {
  it('computes exact remaining seconds for intraday, daily, weekly, and monthly timeframes', () => {
    const nowMs = Date.UTC(2026, 11, 8, 14, 15, 20); // 2026-12-08 14:15:20 UTC
    const nowSec = Math.floor(nowMs / 1000);

    // 1m candle opened at 14:15:00 -> 40s left
    assert.equal(computeCandleCloseRemainingSec('1m', nowSec - 20, nowMs), 40);
    // 5m candle opened at 14:15:00 -> 4m 40s = 280s left
    assert.equal(computeCandleCloseRemainingSec('5m', nowSec - 20, nowMs), 280);
    // 15m candle opened at 14:15:00 -> 14m 40s = 880s left
    assert.equal(computeCandleCloseRemainingSec('15m', nowSec - 20, nowMs), 880);
    // 1h candle opened at 14:00:00 -> 44m 40s = 2680s left
    assert.equal(computeCandleCloseRemainingSec('1h', nowSec - 920, nowMs), 2680);
    // 4h candle opened at 12:00:00 -> 1h 44m 40s = 6280s left
    assert.equal(computeCandleCloseRemainingSec('4h', nowSec - (2 * 3600 + 920), nowMs), 6280);
    // 1D candle opened at 00:00:00 -> 9h 44m 40s = 35080s left
    const dayStart = Math.floor(Date.UTC(2026, 11, 8, 0, 0, 0) / 1000);
    assert.equal(computeCandleCloseRemainingSec('1D', dayStart, nowMs), 9 * 3600 + 44 * 60 + 40);
    // 1W candle opened 3d 16h ago -> 3d 8h left
    const weekRemaining = 3 * 86400 + 8 * 3600;
    assert.equal(
      computeCandleCloseRemainingSec('1W', nowSec - (7 * 86400 - weekRemaining), nowMs),
      weekRemaining,
    );
    // 1M candle opened Dec 1 00:00:00 -> closes Jan 1 00:00:00 (23d 9h 44m 40s left)
    const monthStart = Math.floor(Date.UTC(2026, 11, 1, 0, 0, 0) / 1000);
    const nextMonthStart = Math.floor(Date.UTC(2027, 0, 1, 0, 0, 0) / 1000);
    assert.equal(computeCandleCloseRemainingSec('1M', monthStart, nowMs), nextMonthStart - nowSec);

    // OANDA 1M candle for Dec 2026 opens Nov 30 22:00 UTC -> closes Dec 31 22:00 UTC
    const oandaMonthStart = Math.floor(Date.UTC(2026, 10, 30, 22, 0, 0) / 1000);
    const oandaMonthClose = Math.floor(Date.UTC(2026, 11, 31, 22, 0, 0) / 1000);
    assert.equal(
      computeCandleCloseRemainingSec('1M', oandaMonthStart, nowMs),
      oandaMonthClose - nowSec,
    );
  });

  it('formats countdowns cleanly across seconds, hours, and days', () => {
    assert.equal(formatCandleCountdown(0), '00:00');
    assert.equal(formatCandleCountdown(42), '00:42');
    assert.equal(formatCandleCountdown(280), '04:40');
    assert.equal(formatCandleCountdown(6280), '01:44:40');
    assert.equal(formatCandleCountdown(3 * 86400 + 8 * 3600 + 120), '3d 8h');
  });

  it('falls back to the next timeframe boundary when last candle is stale', () => {
    const nowMs = Date.UTC(2026, 11, 8, 14, 15, 20);
    const staleCandleTime = Math.floor(Date.UTC(2026, 11, 5, 0, 0, 0) / 1000);
    assert.equal(computeCandleCloseRemainingSec('5m', staleCandleTime, nowMs), 280);
  });

  it('detects weekend and non-tradeable market closures accurately', () => {
    // Saturday 2026-12-12 04:43 UTC (Friday 23:43 NY, closed)
    const satUtcMs = Date.UTC(2026, 11, 12, 4, 43, 0);
    assert.equal(isWeekendMarketClosed(satUtcMs), true);
    assert.equal(
      isMarketClosed({
        dataSource: 'oanda-practice',
        category: 'metals',
        nowMs: satUtcMs,
      }),
      true,
    );

    // Sunday 2026-12-13 21:59 UTC (Sunday 16:59 NY -> closed), 22:01 UTC (Sunday 17:01 NY -> open)
    assert.equal(isWeekendMarketClosed(Date.UTC(2026, 11, 13, 21, 59, 0)), true);
    assert.equal(isWeekendMarketClosed(Date.UTC(2026, 11, 13, 22, 1, 0)), false);

    // Weekday Tuesday 2026-12-08 14:15 UTC: open unless OANDA says tradeable=false
    const tueUtcMs = Date.UTC(2026, 11, 8, 14, 15, 0);
    assert.equal(isWeekendMarketClosed(tueUtcMs), false);
    assert.equal(
      isMarketClosed({
        dataSource: 'oanda-practice',
        category: 'metals',
        tradeable: true,
        nowMs: tueUtcMs,
      }),
      false,
    );
    assert.equal(
      isMarketClosed({
        dataSource: 'oanda-practice',
        category: 'metals',
        tradeable: false,
        nowMs: tueUtcMs,
      }),
      true,
    );

    // Dev mock mode stays open even on weekends
    assert.equal(
      isMarketClosed({
        dataSource: 'mock',
        category: 'metals',
        nowMs: satUtcMs,
      }),
      false,
    );
  });

  it('hides countdown pane views and skips ticks while market is closed', () => {
    let closed = true;
    let updateCalls = 0;

    const primitive = new CandleCountdownPrimitive({
      getCandles: () => [
        { time: 1700000000, open: 100, high: 101, low: 99, close: 100.5, volume: 10, complete: true },
      ],
      getTimeframe: () => '1D',
      getSettings: () => DARK_CHART_SETTINGS,
      isReplayActive: () => false,
      isMarketClosed: () => closed,
    });

    primitive.attached({
      series: {
        priceToCoordinate: () => 50,
        priceFormatter: () => ({ format: (v: number) => v.toFixed(2) }),
      } as never,
      chart: {} as never,
      requestUpdate: () => {
        updateCalls += 1;
      },
    });

    assert.equal(primitive.priceAxisPaneViews().length, 0);
    const callsAfterAttach = updateCalls;
    primitive.tick();
    primitive.tick();
    assert.equal(updateCalls, callsAfterAttach);

    closed = false;
    assert.equal(primitive.priceAxisPaneViews().length, 1);
    primitive.tick();
    assert.equal(updateCalls, callsAfterAttach + 1);
  });
});
