import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TickMarkType, type UTCTimestamp } from 'lightweight-charts';
import {
  CHART_TIMEZONE_OPTIONS,
  DARK_CHART_SETTINGS,
  LIGHT_CHART_SETTINGS,
} from '@candlex/shared';
import {
  createChartTimeFormatter,
  createTickMarkFormatter,
  formatClockForTimezone,
  isIntradayTimeframe,
} from '../src/chart/timezoneUtils';

describe('Chart Timezone & Multi-Timeframe Date Formatting', () => {
  it('defaults to UTC-5 New York and exposes UTC-5, UTC-4, and UTC options', () => {
    assert.equal(DARK_CHART_SETTINGS.timezone, 'UTC-5');
    assert.equal(LIGHT_CHART_SETTINGS.timezone, 'UTC-5');
    assert.deepEqual(
      CHART_TIMEZONE_OPTIONS.map((o) => [o.id, o.label]),
      [
        ['UTC-5', '(UTC-5) New York'],
        ['UTC-4', '(UTC-4) New York'],
        ['UTC', '(UTC) Coordinated Universal Time'],
      ],
    );
  });

  it('distinguishes intraday vs calendar timeframes accurately', () => {
    assert.equal(isIntradayTimeframe('1m'), true);
    assert.equal(isIntradayTimeframe('15m'), true);
    assert.equal(isIntradayTimeframe('4h'), true);
    assert.equal(isIntradayTimeframe('1D'), false);
    assert.equal(isIntradayTimeframe('1W'), false);
    assert.equal(isIntradayTimeframe('1M'), false);
  });

  it('formats live clock accurately for UTC-5, UTC-4, and UTC', () => {
    const sample = new Date('2026-12-08T14:19:13.000Z');
    assert.equal(formatClockForTimezone(sample, 'UTC-5'), '09:19:13 UTC-5');
    assert.equal(formatClockForTimezone(sample, 'UTC-4'), '10:19:13 UTC-4');
    assert.equal(formatClockForTimezone(sample, 'UTC'), '14:19:13 UTC');
  });

  it('formats intraday crosshair and axis ticks accurately in UTC-5, UTC-4, and UTC', () => {
    const ts = Math.floor(Date.UTC(2026, 11, 8, 14, 30, 0) / 1000) as UTCTimestamp;
    assert.equal(createChartTimeFormatter('UTC-5', '15m')(ts), "Tue 08 Dec '26  09:30");
    assert.equal(createChartTimeFormatter('UTC-4', '15m')(ts), "Tue 08 Dec '26  10:30");
    assert.equal(createChartTimeFormatter('UTC', '15m')(ts), "Tue 08 Dec '26  14:30");

    assert.equal(createTickMarkFormatter('UTC-5', '15m')(ts, TickMarkType.Time), '09:30');
    assert.equal(createTickMarkFormatter('UTC-4', '15m')(ts, TickMarkType.Time), '10:30');

    // Exact midnight in UTC-5 (05:00 UTC) displays the new calendar date
    const nyMidnight = Math.floor(Date.UTC(2026, 11, 8, 5, 0, 0) / 1000) as UTCTimestamp;
    assert.equal(createTickMarkFormatter('UTC-5', '1h')(nyMidnight, TickMarkType.Time), '8 Dec');

    // 00:00 UTC is 19:00 UTC-5 (not NY midnight): when zoomed in, displays 19:00 rather than a bogus day change
    const utcMidnight = Math.floor(Date.UTC(2026, 11, 8, 0, 0, 0) / 1000) as UTCTimestamp;
    assert.equal(
      createTickMarkFormatter('UTC-5', '1h', () => 24 * 3600)(utcMidnight, TickMarkType.DayOfMonth),
      '19:00',
    );
  });

  it('resolves OANDA 1D, 1W, and 1M NY-session rollover timestamps to exact trading dates', () => {
    // OANDA 1D bar for Tue Dec 8 opens Mon Dec 7 22:00 UTC (17:00 NY)
    const oandaDaily = Math.floor(Date.UTC(2026, 11, 7, 22, 0, 0) / 1000) as UTCTimestamp;
    assert.equal(createChartTimeFormatter('UTC-5', '1D')(oandaDaily), "Tue 08 Dec '26");
    assert.equal(createTickMarkFormatter('UTC-5', '1D')(oandaDaily, TickMarkType.DayOfMonth), '8');

    // OANDA 1W bar for week of Mon Dec 7 opens Fri Dec 4 22:00 UTC
    const oandaWeekly = Math.floor(Date.UTC(2026, 11, 4, 22, 0, 0) / 1000) as UTCTimestamp;
    assert.equal(createChartTimeFormatter('UTC-5', '1W')(oandaWeekly), "Mon 07 Dec '26");
    assert.equal(createTickMarkFormatter('UTC-5', '1W')(oandaWeekly, TickMarkType.DayOfMonth), '7');

    // OANDA 1M bar for Dec 2026 opens Nov 30 22:00 UTC; Jan 2026 opens Dec 31 2025 22:00 UTC
    const oandaMonthlyDec = Math.floor(Date.UTC(2026, 10, 30, 22, 0, 0) / 1000) as UTCTimestamp;
    const oandaMonthlyJan = Math.floor(Date.UTC(2025, 11, 31, 22, 0, 0) / 1000) as UTCTimestamp;
    assert.equal(createChartTimeFormatter('UTC-5', '1M')(oandaMonthlyDec), "Dec '26");
    assert.equal(createTickMarkFormatter('UTC-5', '1M')(oandaMonthlyDec, TickMarkType.Month), 'Dec');
    assert.equal(createTickMarkFormatter('UTC-5', '1M')(oandaMonthlyJan, TickMarkType.Month), '2026');
  });
});
