import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARK_CHART_SETTINGS, LIGHT_CHART_SETTINGS, type Candle } from '@candlex/shared';
import { computePositionProgress } from '../src/chart/primitives/PositionPrimitive';

const SAMPLE_CANDLES: Candle[] = [
  { time: 1000, open: 100, high: 102, low: 99, close: 101, volume: 10, complete: true },
  { time: 2000, open: 101, high: 105, low: 98, close: 104, volume: 10, complete: true },
  { time: 3000, open: 104, high: 108, low: 102, close: 107, volume: 10, complete: true },
  { time: 4000, open: 107, high: 112, low: 106, close: 111, volume: 10, complete: true },
  { time: 5000, open: 111, high: 115, low: 90, close: 92, volume: 10, complete: true },
];

describe('Position Progress Calculation', () => {
  it('defaults showPositionProgressLine to true in both chart themes', () => {
    assert.equal(DARK_CHART_SETTINGS.showPositionProgressLine, true);
    assert.equal(LIGHT_CHART_SETTINGS.showPositionProgressLine, true);
  });

  it('detects Long target hit at the first qualifying candle', () => {
    const progress = computePositionProgress(
      SAMPLE_CANDLES,
      true,
      1000,
      5000,
      100,
      110,
      95,
    );
    assert.deepEqual(progress, {
      status: 'target',
      exitTime: 4000,
      exitPrice: 110,
      isProfit: true,
    });
  });

  it('detects Long stop-loss hit before end of box', () => {
    const progress = computePositionProgress(
      SAMPLE_CANDLES,
      true,
      1000,
      5000,
      100,
      120,
      98,
    );
    assert.deepEqual(progress, {
      status: 'stop',
      exitTime: 2000,
      exitPrice: 98,
      isProfit: false,
    });
  });

  it('tracks open Long position progress using latest candle close in range', () => {
    const progress = computePositionProgress(
      SAMPLE_CANDLES,
      true,
      1000,
      3000,
      100,
      120,
      90,
    );
    assert.deepEqual(progress, {
      status: 'open',
      exitTime: 3000,
      exitPrice: 107,
      isProfit: true,
    });
  });

  it('detects Short target hit and Short stop hit accurately', () => {
    const targetHit = computePositionProgress(
      SAMPLE_CANDLES,
      false,
      1000,
      5000,
      105,
      95,
      120,
    );
    assert.deepEqual(targetHit, {
      status: 'target',
      exitTime: 5000,
      exitPrice: 95,
      isProfit: true,
    });

    const stopHit = computePositionProgress(
      SAMPLE_CANDLES,
      false,
      1000,
      5000,
      102,
      90,
      107,
    );
    assert.deepEqual(stopHit, {
      status: 'stop',
      exitTime: 3000,
      exitPrice: 107,
      isProfit: false,
    });
  });

  it('returns null when no candles fall within the position time range', () => {
    const progress = computePositionProgress(
      SAMPLE_CANDLES,
      true,
      6000,
      9000,
      100,
      110,
      95,
    );
    assert.equal(progress, null);
  });

  it('tracks open progress for an intraday position inside a single higher-timeframe candle', () => {
    const t = (iso: string) => Math.floor(Date.parse(iso) / 1000);
    const dailyCandles: Candle[] = [
      { time: t('2026-12-09T22:00:00Z'), open: 3750, high: 3770, low: 3640, close: 3720, volume: 100, complete: true },
      { time: t('2026-12-10T22:00:00Z'), open: 3720, high: 3740, low: 3680, close: 3732, volume: 120, complete: true },
    ];

    const progress = computePositionProgress(
      dailyCandles,
      true,
      t('2026-12-11T16:00:00Z'),
      t('2026-12-11T19:00:00Z'),
      3693,
      3740,
      3683,
      '1D',
    );
    assert.deepEqual(progress, {
      status: 'open',
      exitTime: t('2026-12-11T19:00:00Z'),
      exitPrice: 3732,
      isProfit: true,
    });
  });
});
