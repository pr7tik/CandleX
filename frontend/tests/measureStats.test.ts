import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Candle } from '@candlex/shared';
import {
  computeMeasurementStats,
  formatCompactVolume,
  formatMeasurementDuration,
} from '../src/chart/measureStats';

describe('Measure (i-Scale) Calculation Helpers', () => {
  it('computes upward price difference, percentage, pips/points, bar count, duration, and tick volume', () => {
    const candles: Candle[] = [
      { time: 1700000000, open: 3500, high: 3520, low: 3490, close: 3510, volume: 1_000_000, complete: true },
      { time: 1700086400, open: 3510, high: 3590, low: 3505, close: 3580, volume: 800_000, complete: true },
      { time: 1700172800, open: 3580, high: 3650, low: 3570, close: 3630, volume: 650_000, complete: true },
      { time: 1700259200, open: 3630, high: 3720, low: 3620, close: 3700, volume: 400_000, complete: true },
      { time: 1700518400, open: 3700, high: 3800, low: 3690, close: 3790, volume: 230_000, complete: true },
    ];

    const stats = computeMeasurementStats({
      anchorA: { time: 1700000000, price: 3499 },
      anchorB: { time: 1700518400, price: 3790.007 },
      candles,
      timeframe: '1D',
      precision: 4,
      pipLocation: -2,
    });

    assert.equal(stats.isPositive, true);
    assert.equal(stats.barsCount, 4);
    assert.equal(stats.durationLabel, '6d');
    assert.equal(stats.totalVolume, 3_080_000);
    assert.equal(stats.priceLine, '291.0070 (8.32%) 29,100.7');
    assert.equal(stats.barsLine, '4 bars, 6d');
    assert.equal(stats.volumeLine, 'Vol 3.08 M');
  });

  it('computes negative measurements cleanly for downward moves', () => {
    const stats = computeMeasurementStats({
      anchorA: { time: 1700000000, price: 1.1 },
      anchorB: { time: 1700014400, price: 1.095 },
      candles: [
        { time: 1700000000, open: 1.1, high: 1.102, low: 1.098, close: 1.099, volume: 120, complete: true },
        { time: 1700003600, open: 1.099, high: 1.1, low: 1.096, close: 1.097, volume: 150, complete: true },
        { time: 1700007200, open: 1.097, high: 1.098, low: 1.094, close: 1.095, volume: 180, complete: true },
      ],
      timeframe: '1h',
      precision: 5,
      pipLocation: -4,
    });

    assert.equal(stats.isPositive, false);
    assert.equal(stats.durationLabel, '4h');
    assert.equal(stats.totalVolume, 450);
    assert.equal(stats.volumeLine, 'Vol 450');
    assert.ok(stats.priceLine.startsWith('-0.00500 (-0.45%) 50.0'));
  });

  it('formats durations and compact volumes accurately', () => {
    assert.equal(formatMeasurementDuration(2700), '45m');
    assert.equal(formatMeasurementDuration(5400), '1h 30m');
    assert.equal(formatMeasurementDuration(518400), '6d');
    assert.equal(formatCompactVolume(999), '999');
    assert.equal(formatCompactVolume(12500), '12.50 K');
    assert.equal(formatCompactVolume(3080000), '3.08 M');
  });
});
