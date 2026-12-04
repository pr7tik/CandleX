import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_DRAWING_STYLE, type Candle } from '@candlex/shared';
import {
  distanceToSegment,
  hitTestAnchorHandles,
  logicalToTime,
  pointNearRect,
  timeToLogical,
} from '../src/chart/primitives/coordinateUtils';
import { getDrawingChartKey, useDrawingStore } from '../src/stores/useDrawingStore';
import { useWatchlistStore } from '../src/stores/useWatchlistStore';

const SAMPLE_CANDLES: Candle[] = [
  { time: 1700000000, open: 1.08, high: 1.081, low: 1.079, close: 1.0805, volume: 100, complete: true },
  { time: 1700003600, open: 1.0805, high: 1.082, low: 1.08, close: 1.0815, volume: 110, complete: true },
  { time: 1700007200, open: 1.0815, high: 1.083, low: 1.081, close: 1.0825, volume: 120, complete: true },
];

describe('Phase 5 Drawing Coordinates & Store', () => {
  it('defaults new drawings to 1px lineWidth', () => {
    assert.equal(DEFAULT_DRAWING_STYLE.lineWidth, 1);
    const created = useDrawingStore.getState().createDrawing({
      instrument: 'GBP_USD',
      timeframe: '1h',
      toolType: 'long_position',
      anchors: [
        { time: 1700000000, price: 1.26 },
        { time: 1700007200, price: 1.27 },
        { time: 1700007200, price: 1.255 },
      ],
    });
    assert.equal(created.style.lineWidth, 1);
  });

  it('converts timestamps to logical indices and back including interpolation & whitespace extrapolation', () => {
    const l0 = timeToLogical(1700000000, SAMPLE_CANDLES, '1h');
    assert.equal(l0, 0);
    assert.equal(logicalToTime(0, SAMPLE_CANDLES, '1h'), 1700000000);

    const lMid = timeToLogical(1700005400, SAMPLE_CANDLES, '1h');
    assert.equal(lMid, 1.5);
    assert.equal(logicalToTime(1.5, SAMPLE_CANDLES, '1h'), 1700005400);

    const lFuture = timeToLogical(1700014400, SAMPLE_CANDLES, '1h');
    assert.equal(lFuture, 4);
    assert.equal(logicalToTime(4, SAMPLE_CANDLES, '1h'), 1700014400);
  });

  it('performs accurate segment, rectangle, and handle hit-testing', () => {
    assert.ok(distanceToSegment(50, 52, 0, 50, 100, 50) <= 3);
    assert.ok(distanceToSegment(50, 80, 0, 50, 100, 50) > 25);

    assert.equal(pointNearRect(25, 25, 10, 10, 40, 40), true);
    assert.equal(pointNearRect(60, 60, 10, 10, 40, 40), false);

    const handle = hitTestAnchorHandles(102, 48, [
      { x: 10, y: 20 },
      { x: 100, y: 50 },
    ]);
    assert.equal(handle, 1);
  });

  it('stores drawings per instrument/timeframe, supports lock protection, and undo/redo', () => {
    const keyEur1h = getDrawingChartKey('EUR_USD', '1h');
    const keyEur15m = getDrawingChartKey('EUR_USD', '15m');

    const created = useDrawingStore.getState().createDrawing({
      instrument: 'EUR_USD',
      timeframe: '1h',
      toolType: 'trendline',
      anchors: [
        { time: 1700000000, price: 1.08 },
        { time: 1700007200, price: 1.085 },
      ],
    });

    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 1);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur15m], undefined);

    useDrawingStore.getState().updateDrawingStyle(keyEur1h, created.id, {
      color: '#ef4444',
      lineWidth: 3,
    });
    useDrawingStore.getState().toggleDrawingVisibility(keyEur1h, created.id);
    const updated = useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.[0];
    assert.equal(updated?.style.color, '#ef4444');
    assert.equal(updated?.style.lineWidth, 3);
    assert.equal(updated?.visible, false);

    useDrawingStore.getState().toggleDrawingLock(keyEur1h, created.id);
    useDrawingStore.getState().deleteDrawing(keyEur1h, created.id);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 1);

    useDrawingStore.getState().toggleDrawingLock(keyEur1h, created.id);
    useDrawingStore.getState().deleteDrawing(keyEur1h, created.id);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 0);

    useDrawingStore.getState().undo(keyEur1h);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 1);

    useDrawingStore.getState().redo(keyEur1h);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 0);
  });

  it('defaults watchlist/redlist to symbolsOnly compact view', () => {
    assert.equal(useWatchlistStore.getState().symbolsOnly, true);
  });

  it('defaults activeTool and cursorVariant to crosshair', () => {
    assert.equal(useDrawingStore.getState().activeTool, 'crosshair');
    assert.equal(useDrawingStore.getState().cursorVariant, 'crosshair');
  });
});
