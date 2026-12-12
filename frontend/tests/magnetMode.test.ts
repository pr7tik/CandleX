import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Candle } from '@candlex/shared';
import {
  MAGNET_SNAP_RADIUS_PX,
  snapToNearestCandleOhlc,
} from '../src/chart/primitives/coordinateUtils';
import { useDrawingStore } from '../src/stores/useDrawingStore';

const MAGNET_CANDLES: Candle[] = [
  {
    time: 1700000000,
    open: 100,
    high: 110,
    low: 95,
    close: 105,
    volume: 100,
    complete: true,
  },
  {
    time: 1700003600,
    open: 105,
    high: 120,
    low: 102,
    close: 115,
    volume: 120,
    complete: true,
  },
];

// Simple deterministic linear screen projection: 10px per price unit (inverted Y), 20px per candle
const timeToX = (timeSec: number) => {
  const idx = MAGNET_CANDLES.findIndex((c) => c.time === timeSec);
  return idx === -1 ? null : 100 + idx * 20;
};
const priceToY = (price: number) => 400 - (price - 90) * 10;

describe('3-Intensity OHLC Magnet', () => {
  beforeEach(() => {
    useDrawingStore.getState().setMagnetMode(false, 'weak');
  });

  it('toggles magnet and selects weak, medium, or strong intensities in store', () => {
    const store = useDrawingStore.getState();
    assert.equal(useDrawingStore.getState().magnetEnabled, false);
    assert.equal(useDrawingStore.getState().magnetIntensity, 'weak');

    store.setMagnetMode(true, 'medium');
    assert.equal(useDrawingStore.getState().magnetEnabled, true);
    assert.equal(useDrawingStore.getState().magnetIntensity, 'medium');

    store.toggleMagnet();
    assert.equal(useDrawingStore.getState().magnetEnabled, false);
    assert.equal(useDrawingStore.getState().magnetIntensity, 'medium');

    store.setMagnetMode(true, 'strong');
    assert.equal(useDrawingStore.getState().magnetEnabled, true);
    assert.equal(useDrawingStore.getState().magnetIntensity, 'strong');
  });

  it('applies distinct vertical snap thresholds for weak, medium, and strong intensities', () => {
    assert.equal(MAGNET_SNAP_RADIUS_PX.weak, 14);
    assert.equal(MAGNET_SNAP_RADIUS_PX.medium, 42);
    assert.equal(MAGNET_SNAP_RADIUS_PX.strong, Number.POSITIVE_INFINITY);

    const candle = MAGNET_CANDLES[0];
    const highY = priceToY(candle.high); // y = 200

    // 10px away from high -> snaps under all 3 intensities
    const closeResult = snapToNearestCandleOhlc({
      rawTime: candle.time,
      cursorX: 102,
      cursorY: highY - 10,
      candles: MAGNET_CANDLES,
      intensity: 'weak',
      timeToX,
      priceToY,
    });
    assert.equal(closeResult?.anchor.price, candle.high);
    assert.equal(closeResult?.ohlcKind, 'high');

    // 25px away from high -> weak ignores it, medium & strong snap to high
    const midDistWeak = snapToNearestCandleOhlc({
      rawTime: candle.time,
      cursorX: 102,
      cursorY: highY - 25,
      candles: MAGNET_CANDLES,
      intensity: 'weak',
      timeToX,
      priceToY,
    });
    assert.equal(midDistWeak, null);

    const midDistMedium = snapToNearestCandleOhlc({
      rawTime: candle.time,
      cursorX: 102,
      cursorY: highY - 25,
      candles: MAGNET_CANDLES,
      intensity: 'medium',
      timeToX,
      priceToY,
    });
    assert.equal(midDistMedium?.anchor.price, candle.high);

    // 120px away from high -> weak and medium ignore it, strong still locks to closest OHLC (high)
    const farDistMedium = snapToNearestCandleOhlc({
      rawTime: candle.time,
      cursorX: 102,
      cursorY: highY - 120,
      candles: MAGNET_CANDLES,
      intensity: 'medium',
      timeToX,
      priceToY,
    });
    assert.equal(farDistMedium, null);

    const farDistStrong = snapToNearestCandleOhlc({
      rawTime: candle.time,
      cursorX: 102,
      cursorY: highY - 120,
      candles: MAGNET_CANDLES,
      intensity: 'strong',
      timeToX,
      priceToY,
    });
    assert.equal(farDistStrong?.anchor.price, candle.high);
    assert.equal(farDistStrong?.anchor.time, candle.time);
  });

  it('snaps line/area series strictly to close price', () => {
    const candle = MAGNET_CANDLES[1]; // high: 120, close: 115
    const highY = priceToY(candle.high);
    const snappedLine = snapToNearestCandleOhlc({
      rawTime: candle.time,
      cursorX: 121,
      cursorY: highY,
      candles: MAGNET_CANDLES,
      intensity: 'strong',
      singleValueOnly: true,
      timeToX,
      priceToY,
    });
    assert.equal(snappedLine?.anchor.price, candle.close);
    assert.equal(snappedLine?.ohlcKind, 'close');
  });
});
