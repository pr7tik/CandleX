import type {
  IChartApiBase,
  ISeriesApi,
  Logical,
  SeriesType,
  Time,
  UTCTimestamp,
} from 'lightweight-charts';
import {
  DEFAULT_FIB_EXTENSION_LEVELS,
  DEFAULT_FIB_RETRACEMENT_LEVELS,
  getTimeframeConfig,
  type Candle,
  type DrawingAnchor,
  type DrawingLineStyle,
  type DrawingObject,
  type Timeframe,
} from '@candlex/shared';

export interface ScreenPoint {
  x: number;
  y: number;
}

export function timeToLogical(
  timeSec: number,
  candles: readonly Candle[],
  timeframe: Timeframe,
): number | null {
  if (candles.length === 0) return null;
  const tfSec = getTimeframeConfig(timeframe).seconds || 60;
  const first = candles[0];
  const lastIdx = candles.length - 1;
  const last = candles[lastIdx];

  if (timeSec <= first.time) {
    return (timeSec - first.time) / tfSec;
  }
  if (timeSec >= last.time) {
    return lastIdx + (timeSec - last.time) / tfSec;
  }

  // Binary search for bracketing candles [lo, lo + 1]
  let lo = 0;
  let hi = lastIdx;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time === timeSec) {
      return mid;
    }
    if (candles[mid].time < timeSec) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const left = candles[lo];
  const right = candles[hi];
  if (right.time === left.time) return lo;
  return lo + (timeSec - left.time) / (right.time - left.time);
}

export function logicalToTime(
  logical: number,
  candles: readonly Candle[],
  timeframe: Timeframe,
): number | null {
  if (candles.length === 0) return null;
  const tfSec = getTimeframeConfig(timeframe).seconds || 60;
  const lastIdx = candles.length - 1;

  if (logical <= 0) {
    return Math.round(candles[0].time + logical * tfSec);
  }
  if (logical >= lastIdx) {
    return Math.round(candles[lastIdx].time + (logical - lastIdx) * tfSec);
  }

  const lo = Math.floor(logical);
  const hi = Math.min(lastIdx, lo + 1);
  const frac = logical - lo;
  return Math.round(candles[lo].time + frac * (candles[hi].time - candles[lo].time));
}

export function timeToScreenX(
  timeSec: number,
  chart: IChartApiBase<Time>,
  candles: readonly Candle[],
  timeframe: Timeframe,
): number | null {
  const timeScale = chart.timeScale();
  const direct = timeScale.timeToCoordinate(timeSec as UTCTimestamp);
  if (direct !== null) {
    return direct;
  }

  const logical = timeToLogical(timeSec, candles, timeframe);
  if (logical === null) return null;

  const coord = timeScale.logicalToCoordinate(logical as Logical);
  if (coord !== null) {
    return coord;
  }

  const range = timeScale.getVisibleLogicalRange();
  const width = timeScale.width();
  if (!range || width <= 0 || range.to === range.from) return null;
  return ((logical - range.from) / (range.to - range.from)) * width;
}

export function screenXToTime(
  x: number,
  chart: IChartApiBase<Time>,
  candles: readonly Candle[],
  timeframe: Timeframe,
): number | null {
  const timeScale = chart.timeScale();
  const direct = timeScale.coordinateToTime(x);
  if (typeof direct === 'number') {
    return direct;
  }

  const logical = timeScale.coordinateToLogical(x);
  if (logical !== null) {
    return logicalToTime(logical, candles, timeframe);
  }

  const range = timeScale.getVisibleLogicalRange();
  const width = timeScale.width();
  if (!range || width <= 0) return null;
  const estLogical = range.from + (x / width) * (range.to - range.from);
  return logicalToTime(estLogical, candles, timeframe);
}

export function anchorToScreen(
  anchor: DrawingAnchor,
  chart: IChartApiBase<Time>,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  timeframe: Timeframe,
): ScreenPoint | null {
  const x = timeToScreenX(anchor.time, chart, candles, timeframe);
  const y = series.priceToCoordinate(anchor.price);
  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  return { x, y };
}

export function screenToAnchor(
  point: ScreenPoint,
  chart: IChartApiBase<Time>,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  timeframe: Timeframe,
): DrawingAnchor | null {
  const time = screenXToTime(point.x, chart, candles, timeframe);
  const price = series.coordinateToPrice(point.y);
  if (time === null || price === null || !Number.isFinite(time) || !Number.isFinite(price)) {
    return null;
  }
  return { time, price };
}

export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function pointNearRect(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tolerance = 6,
): boolean {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);

  return (
    px >= minX - tolerance &&
    px <= maxX + tolerance &&
    py >= minY - tolerance &&
    py <= maxY + tolerance
  );
}

export function hitTestAnchorHandles(
  px: number,
  py: number,
  points: readonly ScreenPoint[],
  radius = 8,
): number {
  for (let i = 0; i < points.length; i += 1) {
    if (Math.hypot(px - points[i].x, py - points[i].y) <= radius) {
      return i;
    }
  }
  return -1;
}

export function hitTestDrawingGeometry(
  px: number,
  py: number,
  drawing: DrawingObject,
  points: readonly ScreenPoint[],
  series: ISeriesApi<SeriesType, Time>,
  paneWidth: number,
  tolerance = 7,
): boolean {
  if (points.length === 0) return false;

  switch (drawing.toolType) {
    case 'trendline':
    case 'arrow':
    case 'arrow_marker': {
      if (points.length < 2) return false;
      const effTolerance =
        drawing.toolType === 'arrow_marker' ? tolerance + 5 : tolerance;
      return (
        distanceToSegment(px, py, points[0].x, points[0].y, points[1].x, points[1].y) <=
        effTolerance
      );
    }

    case 'brush':
    case 'highlighter':
    case 'path': {
      if (points.length === 0) return false;
      const effTolerance =
        drawing.toolType === 'highlighter'
          ? Math.max(tolerance, Math.max(12, drawing.style.lineWidth * 5) / 2 + 2)
          : Math.max(tolerance, drawing.style.lineWidth / 2 + 4);
      if (points.length === 1) {
        return Math.hypot(px - points[0].x, py - points[0].y) <= effTolerance;
      }
      for (let i = 0; i < points.length - 1; i += 1) {
        if (
          distanceToSegment(
            px,
            py,
            points[i].x,
            points[i].y,
            points[i + 1].x,
            points[i + 1].y,
          ) <= effTolerance
        ) {
          return true;
        }
      }
      return false;
    }

    case 'circle': {
      if (points.length < 2) return false;
      const r = Math.max(2, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y));
      return Math.hypot(px - points[0].x, py - points[0].y) <= r + tolerance;
    }

    case 'ellipse': {
      if (points.length < 2) return false;
      const cx = (points[0].x + points[1].x) / 2;
      const cy = (points[0].y + points[1].y) / 2;
      const rx = Math.max(2, Math.abs(points[1].x - points[0].x) / 2) + tolerance;
      const ry = Math.max(2, Math.abs(points[1].y - points[0].y) / 2) + tolerance;
      const norm = ((px - cx) * (px - cx)) / (rx * rx) + ((py - cy) * (py - cy)) / (ry * ry);
      return norm <= 1;
    }

    case 'vertical_line': {
      return Math.abs(px - points[0].x) <= tolerance;
    }

    case 'rectangle': {
      if (points.length < 2) return false;
      return pointNearRect(px, py, points[0].x, points[0].y, points[1].x, points[1].y, tolerance);
    }

    case 'long_position':
    case 'short_position': {
      if (points.length < 3) return false;
      const minX = Math.min(points[0].x, points[1].x, points[2].x);
      const maxX = Math.max(points[0].x, points[1].x, points[2].x);
      const minY = Math.min(points[0].y, points[1].y, points[2].y);
      const maxY = Math.max(points[0].y, points[1].y, points[2].y);
      return pointNearRect(px, py, minX, minY, maxX, maxY, tolerance);
    }

    case 'fib_retracement': {
      if (points.length < 2 || drawing.anchors.length < 2) return false;
      const minX = Math.min(points[0].x, points[1].x);
      const maxX = Math.max(points[0].x, points[1].x);
      if (px < minX - tolerance || px > maxX + tolerance) {
        return (
          distanceToSegment(px, py, points[0].x, points[0].y, points[1].x, points[1].y) <=
          tolerance
        );
      }
      const p1Price = drawing.anchors[0].price;
      const p2Price = drawing.anchors[1].price;
      const diff = p2Price - p1Price;
      for (const lvl of DEFAULT_FIB_RETRACEMENT_LEVELS) {
        const y = series.priceToCoordinate(p2Price - diff * lvl);
        if (y !== null && Math.abs(py - y) <= tolerance) {
          return true;
        }
      }
      return (
        distanceToSegment(px, py, points[0].x, points[0].y, points[1].x, points[1].y) <=
        tolerance
      );
    }

    case 'fib_extension': {
      if (points.length < 3 || drawing.anchors.length < 3) return false;
      const startX = Math.min(points[0].x, points[1].x, points[2].x);
      const endX = Math.max(points[2].x + 140, Math.min(paneWidth, points[2].x + 260));
      const impulse = drawing.anchors[1].price - drawing.anchors[0].price;

      if (px >= startX - tolerance && px <= endX + tolerance) {
        for (const lvl of DEFAULT_FIB_EXTENSION_LEVELS) {
          const y = series.priceToCoordinate(drawing.anchors[2].price + impulse * lvl);
          if (y !== null && Math.abs(py - y) <= tolerance) {
            return true;
          }
        }
      }
      return (
        distanceToSegment(px, py, points[0].x, points[0].y, points[1].x, points[1].y) <=
          tolerance ||
        distanceToSegment(px, py, points[1].x, points[1].y, points[2].x, points[2].y) <=
          tolerance
      );
    }

    case 'text': {
      const text = drawing.text?.trim() || 'Text';
      const lines = text.split('\n');
      const fontSize = drawing.style.fontSize ?? 12;
      const maxChars = Math.max(...lines.map((l) => l.length), 4);
      const approxWidth = Math.max(48, maxChars * (fontSize * 0.62) + 16);
      const approxHeight = lines.length * (fontSize * 1.35) + 10;
      return (
        px >= points[0].x - 6 &&
        px <= points[0].x + approxWidth &&
        py >= points[0].y - approxHeight / 2 - 4 &&
        py <= points[0].y + approxHeight / 2 + 4
      );
    }
  }
}

export function applyCanvasLineStyle(
  ctx: CanvasRenderingContext2D,
  lineStyle: DrawingLineStyle,
  lineWidth: number,
): void {
  if (lineStyle === 'dashed') {
    ctx.setLineDash([Math.max(5, lineWidth * 3), Math.max(4, lineWidth * 2)]);
  } else if (lineStyle === 'dotted') {
    ctx.setLineDash([Math.max(2, lineWidth), Math.max(3, lineWidth * 1.5)]);
  } else {
    ctx.setLineDash([]);
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return `rgba(56, 189, 248, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export type OhlcMagnetIntensity = 'weak' | 'medium' | 'strong';

export const MAGNET_SNAP_RADIUS_PX: Record<OhlcMagnetIntensity, number> = {
  weak: 14,
  medium: 42,
  strong: Number.POSITIVE_INFINITY,
};

export interface MagnetSnapResult {
  anchor: DrawingAnchor;
  screen: ScreenPoint;
  ohlcKind: 'open' | 'high' | 'low' | 'close';
}

export function findNearestCandleIndexByTime(
  candles: readonly Candle[],
  timeSec: number,
): number {
  if (candles.length === 0) return -1;
  let lo = 0;
  let hi = candles.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time < timeSec) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  if (lo > 0) {
    const prev = candles[lo - 1];
    const curr = candles[lo];
    if (Math.abs(prev.time - timeSec) < Math.abs(curr.time - timeSec)) {
      return lo - 1;
    }
  }
  return lo;
}

export function snapToNearestCandleOhlc(params: {
  rawTime: number;
  cursorX: number;
  cursorY: number;
  candles: readonly Candle[];
  intensity: OhlcMagnetIntensity;
  singleValueOnly?: boolean;
  barSpacingPx?: number;
  timeToX: (timeSec: number) => number | null;
  priceToY: (price: number) => number | null;
}): MagnetSnapResult | null {
  const {
    rawTime,
    cursorX,
    cursorY,
    candles,
    intensity,
    singleValueOnly = false,
    barSpacingPx = 8,
    timeToX,
    priceToY,
  } = params;

  const idx = findNearestCandleIndexByTime(candles, rawTime);
  if (idx < 0) return null;

  const candle = candles[idx];
  const candleX = timeToX(candle.time);
  if (candleX === null || !Number.isFinite(candleX)) return null;

  const maxHorizReach =
    intensity === 'strong'
      ? Math.max(barSpacingPx * 1.25, 22)
      : intensity === 'medium'
        ? Math.max(barSpacingPx * 0.9, 14)
        : Math.max(barSpacingPx * 0.7, 10);

  if (Math.abs(cursorX - candleX) > maxHorizReach) {
    return null;
  }

  const candidates: Array<{ kind: 'open' | 'high' | 'low' | 'close'; price: number }> =
    singleValueOnly
      ? [{ kind: 'close', price: candle.close }]
      : [
          { kind: 'high', price: candle.high },
          { kind: 'low', price: candle.low },
          { kind: 'open', price: candle.open },
          { kind: 'close', price: candle.close },
        ];

  let best: { kind: 'open' | 'high' | 'low' | 'close'; price: number; y: number; dist: number } | null =
    null;

  for (const item of candidates) {
    const py = priceToY(item.price);
    if (py === null || !Number.isFinite(py)) continue;
    const dist = Math.abs(py - cursorY);
    if (!best || dist < best.dist) {
      best = { kind: item.kind, price: item.price, y: py, dist };
    }
  }

  if (!best) return null;

  const verticalRadius = MAGNET_SNAP_RADIUS_PX[intensity];
  if (best.dist > verticalRadius) {
    return null;
  }

  return {
    anchor: { time: candle.time, price: best.price },
    screen: { x: candleX, y: best.y },
    ohlcKind: best.kind,
  };
}

export function resolveMagnetSnapPoint(
  point: ScreenPoint,
  chart: IChartApiBase<Time>,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  timeframe: Timeframe,
  intensity: OhlcMagnetIntensity,
  singleValueOnly = false,
): MagnetSnapResult | null {
  if (candles.length === 0) return null;
  const rawTime = screenXToTime(point.x, chart, candles, timeframe);
  if (rawTime === null) return null;

  const barSpacingPx = chart.timeScale().options().barSpacing || 8;
  return snapToNearestCandleOhlc({
    rawTime,
    cursorX: point.x,
    cursorY: point.y,
    candles,
    intensity,
    singleValueOnly,
    barSpacingPx,
    timeToX: (t) => timeToScreenX(t, chart, candles, timeframe),
    priceToY: (p) => {
      const y = series.priceToCoordinate(p);
      return y === null ? null : Number(y);
    },
  });
}
