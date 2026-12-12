import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_DRAWING_STYLE, type Candle } from '@candlex/shared';
import {
  applyRectangleHandleDrag,
  distanceToSegment,
  getRectangleHandleScreenPoints,
  hitTestAnchorHandles,
  logicalToTime,
  pointNearRect,
  timeToLogical,
  timeToScreenX,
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

    const brushCreated = useDrawingStore.getState().createDrawing({
      instrument: 'GBP_USD',
      timeframe: '1h',
      toolType: 'brush',
      anchors: [
        { time: 1700000000, price: 1.26 },
        { time: 1700003600, price: 1.265 },
      ],
    });
    assert.equal(brushCreated.style.lineWidth, 2);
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

  it('shares drawings across all timeframes of the same instrument, isolates other instruments, and supports lock & undo/redo', () => {
    const keyEur1h = getDrawingChartKey('EUR_USD', '1h');
    const keyEur15m = getDrawingChartKey('EUR_USD', '15m');
    const keyJpy1h = getDrawingChartKey('USD_JPY', '1h');
    assert.equal(keyEur1h, keyEur15m);
    assert.notEqual(keyEur1h, keyJpy1h);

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
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur15m]?.length, 1);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyJpy1h], undefined);

    useDrawingStore.getState().updateDrawingStyle(keyEur15m, created.id, {
      color: '#ef4444',
      lineWidth: 3,
    });
    useDrawingStore.getState().toggleDrawingVisibility(keyEur15m, created.id);
    const updated = useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.[0];
    assert.equal(updated?.style.color, '#ef4444');
    assert.equal(updated?.style.lineWidth, 3);
    assert.equal(updated?.visible, false);

    useDrawingStore.getState().toggleDrawingLock(keyEur1h, created.id);
    useDrawingStore.getState().deleteDrawing(keyEur15m, created.id);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 1);

    useDrawingStore.getState().toggleDrawingLock(keyEur15m, created.id);
    useDrawingStore.getState().deleteDrawing(keyEur15m, created.id);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 0);

    useDrawingStore.getState().undo(keyEur15m);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur1h]?.length, 1);

    useDrawingStore.getState().redo(keyEur1h);
    assert.equal(useDrawingStore.getState().drawingsByChartKey[keyEur15m]?.length, 0);
  });

  it('merges legacy instrument:timeframe drawing keys into a single per-instrument bucket', () => {
    useDrawingStore.getState().replaceAllDrawings({
      'XAU_USD:1D': [
        {
          id: 'd-daily',
          instrument: 'XAU_USD',
          timeframe: '1D',
          toolType: 'rectangle',
          anchors: [
            { time: 1700000000, price: 3800 },
            { time: 1700086400, price: 3850 },
          ],
          style: { ...DEFAULT_DRAWING_STYLE },
          visible: true,
          locked: false,
          createdAt: 100,
          updatedAt: 100,
        },
      ],
      'XAU_USD:4h': [
        {
          id: 'd-4h',
          instrument: 'XAU_USD',
          timeframe: '4h',
          toolType: 'horizontal_line',
          anchors: [{ time: 1700014400, price: 3825 }],
          style: { ...DEFAULT_DRAWING_STYLE },
          visible: true,
          locked: false,
          createdAt: 200,
          updatedAt: 200,
        },
      ],
    });

    const key1D = getDrawingChartKey('XAU_USD', '1D');
    const key4h = getDrawingChartKey('XAU_USD', '4h');
    const list = useDrawingStore.getState().drawingsByChartKey[key4h] ?? [];
    assert.equal(key1D, 'XAU_USD');
    assert.equal(key4h, 'XAU_USD');
    assert.equal(list.length, 2);
    assert.deepEqual(
      list.map((d) => d.id),
      ['d-daily', 'd-4h'],
    );
  });

  it('defaults watchlist/redlist to symbolsOnly compact view', () => {
    assert.equal(useWatchlistStore.getState().symbolsOnly, true);
  });

  it('defaults activeTool and cursorVariant to crosshair', () => {
    assert.equal(useDrawingStore.getState().activeTool, 'crosshair');
    assert.equal(useDrawingStore.getState().cursorVariant, 'crosshair');
  });

  it('computes 8 rectangle handles and resizes corners/edges & independent border/fill styles cleanly', () => {
    const handles = getRectangleHandleScreenPoints(
      { x: 100, y: 200 },
      { x: 300, y: 100 },
    );
    assert.equal(handles.length, 8);
    assert.deepEqual(handles[0], { x: 100, y: 100 }); // TL
    assert.deepEqual(handles[1], { x: 300, y: 100 }); // TR
    assert.deepEqual(handles[2], { x: 300, y: 200 }); // BR
    assert.deepEqual(handles[3], { x: 100, y: 200 }); // BL
    assert.deepEqual(handles[4], { x: 200, y: 100 }); // TC
    assert.deepEqual(handles[5], { x: 300, y: 150 }); // RC
    assert.deepEqual(handles[6], { x: 200, y: 200 }); // BC
    assert.deepEqual(handles[7], { x: 100, y: 150 }); // LC

    const initialAnchors = [
      { time: 1700000000, price: 1.1 },
      { time: 1700007200, price: 1.2 },
    ];
    // Anchor 0 is left/bottom (y=200), Anchor 1 is right/top (y=100)
    const edges = { leftIdx: 0 as const, rightIdx: 1 as const, topIdx: 1 as const, bottomIdx: 0 as const };

    // Top-center (4) only updates top price (Anchor 1 price), preserving time
    const topMoved = applyRectangleHandleDrag(
      initialAnchors,
      4,
      { time: 1700009999, price: 1.25 },
      edges,
    );
    assert.equal(topMoved[1].price, 1.25);
    assert.equal(topMoved[1].time, 1700007200);
    assert.equal(topMoved[0].price, 1.1);

    // Right-center (5) only updates right time (Anchor 1 time), preserving price
    const rightMoved = applyRectangleHandleDrag(
      initialAnchors,
      5,
      { time: 1700010800, price: 1.99 },
      edges,
    );
    assert.equal(rightMoved[1].time, 1700010800);
    assert.equal(rightMoved[1].price, 1.2);

    // Independent border and fill color updates
    const rect = useDrawingStore.getState().createDrawing({
      instrument: 'EUR_USD',
      timeframe: '1h',
      toolType: 'rectangle',
      anchors: initialAnchors,
    });
    const chartKey = getDrawingChartKey('EUR_USD', '1h');
    useDrawingStore.getState().updateDrawingStyle(chartKey, rect.id, {
      color: '#2962ff',
      fillColor: '#787b86',
      fillOpacity: 0.25,
      lineWidth: 2,
      lineStyle: 'dashed',
    });
    const updated = useDrawingStore
      .getState()
      .drawingsByChartKey[chartKey]?.find((d) => d.id === rect.id);
    assert.equal(updated?.style.color, '#2962ff');
    assert.equal(updated?.style.fillColor, '#787b86');
    assert.equal(updated?.style.fillOpacity, 0.25);
    assert.equal(updated?.style.lineWidth, 2);
    assert.equal(updated?.style.lineStyle, 'dashed');
  });

  it('interpolates sub-bar X coordinates across timeframes without snapping non-integer logical indices to 0', () => {
    // 30m candles: bar 0 = 1700000400, bar 1 = 1700002200, bar 2 = 1700004000
    const candles30m: Candle[] = [
      { time: 1700000400, open: 100, high: 101, low: 99, close: 100.5, volume: 10, complete: true },
      { time: 1700002200, open: 100.5, high: 102, low: 100, close: 101.5, volume: 12, complete: true },
      { time: 1700004000, open: 101.5, high: 103, low: 101, close: 102, volume: 15, complete: true },
    ];

    // Mock Lightweight Charts timeScale behavior: logicalToCoordinate returns 0 for non-integer indices
    const barSpacing = 20;
    const baseLeft = 200;
    const mockChart = {
      timeScale: () => ({
        timeToCoordinate: (t: number) => {
          const idx = candles30m.findIndex((c) => c.time === t);
          return idx === -1 ? null : baseLeft + idx * barSpacing;
        },
        logicalToCoordinate: (logical: number) => {
          if (!Number.isInteger(logical)) return 0;
          return baseLeft + logical * barSpacing;
        },
        getVisibleLogicalRange: () => ({ from: -10, to: 10 }),
        width: () => 800,
        options: () => ({ barSpacing }),
      }),
    };

    // 15m anchor halfway between bar 0 (1700000400) and bar 1 (1700002200)
    const mid15mTime = 1700001300;
    assert.equal(timeToScreenX(mid15mTime, mockChart as never, candles30m, '30m'), 210);

    // 15m anchor 0.5 bars before bar 0
    const beforeTime = 1699999500;
    assert.equal(timeToScreenX(beforeTime, mockChart as never, candles30m, '30m'), 190);

    // 15m anchor 1.5 bars after bar 2 (whitespace)
    const futureTime = 1700006700;
    assert.equal(timeToScreenX(futureTime, mockChart as never, candles30m, '30m'), 270);
  });

  it('snaps intraday anchors to containing bars on 4h, 1D, 1W, and 1M instead of shifting into whitespace', () => {
    const t = (iso: string) => Math.floor(Date.parse(iso) / 1000);

    // 4h OANDA bars (14:00Z and 18:00Z on 2026-12-11)
    const candles4h: Candle[] = [
      { time: t('2026-12-11T10:00:00Z'), open: 3720, high: 3730, low: 3715, close: 3723, volume: 10, complete: true },
      { time: t('2026-12-11T14:00:00Z'), open: 3720, high: 3732, low: 3683, close: 3720, volume: 20, complete: true },
      { time: t('2026-12-11T18:00:00Z'), open: 3719, high: 3733, low: 3715, close: 3732, volume: 30, complete: true },
    ];
    // 16:00Z (11:00 NY) falls inside 14:00Z bar (index 1); 19:00Z (14:00 NY) falls inside last bar 18:00Z (index 2)
    assert.equal(timeToLogical(t('2026-12-11T16:00:00Z'), candles4h, '4h'), 1);
    assert.equal(timeToLogical(t('2026-12-11T19:00:00Z'), candles4h, '4h'), 2);
    // Past bar close (22:00Z + 4h = Sat 02:00Z) extrapolates to future whitespace
    assert.equal(timeToLogical(t('2026-12-12T02:00:00Z'), candles4h, '4h'), 4);

    // 1D OANDA bars (Dec 09 22:00Z = Dec 10 session, Dec 10 22:00Z = Dec 11 session)
    const candles1D: Candle[] = [
      { time: t('2026-12-09T22:00:00Z'), open: 3750, high: 3770, low: 3640, close: 3720, volume: 100, complete: true },
      { time: t('2026-12-10T22:00:00Z'), open: 3720, high: 3740, low: 3680, close: 3732, volume: 120, complete: true },
    ];
    const dStart = timeToLogical(t('2026-12-11T16:00:00Z'), candles1D, '1D')!;
    const dEnd = timeToLogical(t('2026-12-11T19:00:00Z'), candles1D, '1D')!;
    assert.ok(dStart > 1 && dStart < dEnd && dEnd < 1.42);
    // Width is proportional to 3h/24h inside the daily candle (thin, not collapsed to center)
    assert.ok(Math.abs(dEnd - dStart - (3 / 24) * 0.42) < 1e-9);

    // 1W OANDA bars (Dec 04 22:00Z covers week ending Dec 11 22:00Z)
    const candles1W: Candle[] = [
      { time: t('2026-11-27T22:00:00Z'), open: 3600, high: 3700, low: 3580, close: 3680, volume: 500, complete: true },
      { time: t('2026-12-04T22:00:00Z'), open: 3680, high: 3800, low: 3640, close: 3732, volume: 600, complete: true },
    ];
    const wStart = timeToLogical(t('2026-12-11T16:00:00Z'), candles1W, '1W')!;
    const wEnd = timeToLogical(t('2026-12-11T19:00:00Z'), candles1W, '1W')!;
    assert.ok(wStart > 1.35 && wStart < wEnd && wEnd < 1.42);

    // 1M OANDA bars (Nov 30 22:00Z covers Dec 2026 through Dec 31 22:00Z)
    const candles1M: Candle[] = [
      { time: t('2026-10-31T21:00:00Z'), open: 3500, high: 3650, low: 3450, close: 3600, volume: 2000, complete: true },
      { time: t('2026-11-30T22:00:00Z'), open: 3600, high: 3800, low: 3580, close: 3732, volume: 1800, complete: false },
    ];
    const mEarly = timeToLogical(t('2026-12-11T16:00:00Z'), candles1M, '1M')!;
    const mLate = timeToLogical(t('2026-12-28T12:00:00Z'), candles1M, '1M')!;
    assert.ok(mEarly > 1 && mEarly < mLate && mLate < 1.42);
  });
});
