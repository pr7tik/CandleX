import type { IChartApi, ISeriesApi, SeriesType, UTCTimestamp } from 'lightweight-charts';
import type { Candle, ChartDrawing, DrawingPoint } from '@charting/shared';

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface HitTestResult {
  drawing: ChartDrawing;
  handleIndex: number | null; // null = body hit, 0..N = anchor handle hit
}

export const DEFAULT_FIB_RETRACEMENT_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export const DEFAULT_FIB_EXTENSION_LEVELS = [0, 0.618, 1, 1.272, 1.618, 2.618];

/**
 * Projects a UTC timestamp (seconds) to chart X pixel coordinate.
 * Uses direct timeToCoordinate first, and falls back to logical-index interpolation/extrapolation
 * so drawings remain anchored even in future space or between bars.
 */
export function timeToPixelX(
  chart: IChartApi,
  candles: Candle[],
  barStepSeconds: number,
  time: number,
): number | null {
  const timeScale = chart.timeScale();
  const direct = timeScale.timeToCoordinate(time as UTCTimestamp);
  if (direct !== null) return direct;

  if (candles.length === 0) return null;

  const first = candles[0];
  const last = candles[candles.length - 1];
  const step = Math.max(1, barStepSeconds);

  if (time < first.time) {
    const offsetBars = (time - first.time) / step;
    const coord = timeScale.logicalToCoordinate(offsetBars as never);
    return coord;
  }

  if (time > last.time) {
    const offsetBars = candles.length - 1 + (time - last.time) / step;
    const coord = timeScale.logicalToCoordinate(offsetBars as never);
    return coord;
  }

  // Binary search for surrounding bars to interpolate fractional logical index
  let lo = 0;
  let hi = candles.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time === time) {
      return timeScale.logicalToCoordinate(mid as never);
    }
    if (candles[mid].time < time) lo = mid + 1;
    else hi = mid - 1;
  }

  const rightIdx = Math.min(candles.length - 1, lo);
  const leftIdx = Math.max(0, rightIdx - 1);
  const t0 = candles[leftIdx].time;
  const t1 = candles[rightIdx].time;
  const frac = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
  return timeScale.logicalToCoordinate((leftIdx + frac) as never);
}

/**
 * Converts a screen X pixel back to UTC timestamp (seconds), supporting future right-margin space.
 */
export function pixelXToTime(
  chart: IChartApi,
  candles: Candle[],
  barStepSeconds: number,
  x: number,
): number | null {
  const timeScale = chart.timeScale();
  const direct = timeScale.coordinateToTime(x);
  if (typeof direct === 'number') return direct;

  const logical = timeScale.coordinateToLogical(x);
  if (logical === null || candles.length === 0) return null;

  const step = Math.max(1, barStepSeconds);
  if (logical < 0) {
    return Math.round(candles[0].time + logical * step);
  }
  if (logical >= candles.length - 1) {
    const extraBars = logical - (candles.length - 1);
    return Math.round(candles[candles.length - 1].time + extraBars * step);
  }

  const idx = Math.floor(logical);
  const frac = logical - idx;
  const t0 = candles[idx].time;
  const t1 = candles[idx + 1]?.time ?? t0 + step;
  return Math.round(t0 + frac * (t1 - t0));
}

export function projectPoint(
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  candles: Candle[],
  barStepSeconds: number,
  pt: DrawingPoint,
): ScreenPoint | null {
  const x = timeToPixelX(chart, candles, barStepSeconds, pt.time);
  const y = series.priceToCoordinate(pt.price);
  if (x === null || y === null) return null;
  return { x, y };
}

export function unprojectPoint(
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  candles: Candle[],
  barStepSeconds: number,
  x: number,
  y: number,
  snapToCandle = false,
): DrawingPoint | null {
  const time = pixelXToTime(chart, candles, barStepSeconds, x);
  const rawPrice = series.coordinateToPrice(y);
  if (time === null || rawPrice === null) return null;

  let price = Number(rawPrice);
  if (snapToCandle && candles.length > 0) {
    let nearest: Candle | null = null;
    let bestDiff = Infinity;
    for (const c of candles) {
      const diff = Math.abs(c.time - time);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearest = c;
      }
    }
    if (nearest && bestDiff <= barStepSeconds) {
      const ohlc = [nearest.open, nearest.high, nearest.low, nearest.close];
      let bestPrice = price;
      let minDist = Infinity;
      for (const candidate of ohlc) {
        const cy = series.priceToCoordinate(candidate);
        if (cy !== null && Math.abs(cy - y) < minDist && Math.abs(cy - y) < 20) {
          minDist = Math.abs(cy - y);
          bestPrice = candidate;
        }
      }
      price = bestPrice;
    }
  }

  return { time, price };
}

export function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function hitTestDrawings(
  drawings: ChartDrawing[],
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  candles: Candle[],
  barStepSeconds: number,
  px: number,
  py: number,
  canvasWidth: number,
): HitTestResult | null {
  const HANDLE_RADIUS = 8;
  const LINE_TOLERANCE = 7;

  // Iterate reverse so top-most drawing wins
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    if (!d.visible) continue;

    const screenPts: ScreenPoint[] = [];
    let valid = true;
    for (const pt of d.points) {
      const sp = projectPoint(chart, series, candles, barStepSeconds, pt);
      if (!sp) {
        valid = false;
        break;
      }
      screenPts.push(sp);
    }
    if (!valid || screenPts.length === 0) continue;

    // 1. Check anchor handles first
    for (let h = 0; h < screenPts.length; h++) {
      if (Math.hypot(px - screenPts[h].x, py - screenPts[h].y) <= HANDLE_RADIUS) {
        return { drawing: d, handleIndex: h };
      }
    }

    // 2. Check shape body
    switch (d.toolType) {
      case 'hline': {
        if (Math.abs(py - screenPts[0].y) <= LINE_TOLERANCE) {
          return { drawing: d, handleIndex: null };
        }
        break;
      }
      case 'vline': {
        if (Math.abs(px - screenPts[0].x) <= LINE_TOLERANCE) {
          return { drawing: d, handleIndex: null };
        }
        break;
      }
      case 'trendline': {
        if (
          screenPts.length >= 2 &&
          distanceToSegment(
            px,
            py,
            screenPts[0].x,
            screenPts[0].y,
            screenPts[1].x,
            screenPts[1].y,
          ) <= LINE_TOLERANCE
        ) {
          return { drawing: d, handleIndex: null };
        }
        break;
      }
      case 'rectangle': {
        if (screenPts.length >= 2) {
          const minX = Math.min(screenPts[0].x, screenPts[1].x);
          const maxX = Math.max(screenPts[0].x, screenPts[1].x);
          const minY = Math.min(screenPts[0].y, screenPts[1].y);
          const maxY = Math.max(screenPts[0].y, screenPts[1].y);
          if (
            px >= minX - LINE_TOLERANCE &&
            px <= maxX + LINE_TOLERANCE &&
            py >= minY - LINE_TOLERANCE &&
            py <= maxY + LINE_TOLERANCE
          ) {
            return { drawing: d, handleIndex: null };
          }
        }
        break;
      }
      case 'fib_retracement': {
        if (screenPts.length >= 2) {
          const levels = d.style.fibLevels ?? DEFAULT_FIB_RETRACEMENT_LEVELS;
          const xStart = Math.min(screenPts[0].x, screenPts[1].x);
          const xEnd = Math.max(screenPts[0].x, screenPts[1].x, xStart + 60);
          if (px >= xStart - LINE_TOLERANCE && px <= Math.min(canvasWidth, xEnd + LINE_TOLERANCE)) {
            const p0 = d.points[0].price;
            const p1 = d.points[1].price;
            for (const lvl of levels) {
              const lvlPrice = p1 + (p0 - p1) * lvl;
              const y = series.priceToCoordinate(lvlPrice);
              if (y !== null && Math.abs(py - y) <= LINE_TOLERANCE) {
                return { drawing: d, handleIndex: null };
              }
            }
          }
        }
        break;
      }
      case 'fib_extension': {
        if (screenPts.length >= 3) {
          const levels = d.style.fibLevels ?? DEFAULT_FIB_EXTENSION_LEVELS;
          const xStart = Math.min(screenPts[0].x, screenPts[2].x);
          const xEnd = Math.max(screenPts[1].x, screenPts[2].x + 120);
          if (px >= xStart - LINE_TOLERANCE && px <= Math.min(canvasWidth, xEnd)) {
            const swing = d.points[1].price - d.points[0].price;
            for (const lvl of levels) {
              const lvlPrice = d.points[2].price + swing * lvl;
              const y = series.priceToCoordinate(lvlPrice);
              if (y !== null && Math.abs(py - y) <= LINE_TOLERANCE) {
                return { drawing: d, handleIndex: null };
              }
            }
          }
          if (
            distanceToSegment(
              px,
              py,
              screenPts[0].x,
              screenPts[0].y,
              screenPts[1].x,
              screenPts[1].y,
            ) <= LINE_TOLERANCE ||
            distanceToSegment(
              px,
              py,
              screenPts[1].x,
              screenPts[1].y,
              screenPts[2].x,
              screenPts[2].y,
            ) <= LINE_TOLERANCE
          ) {
            return { drawing: d, handleIndex: null };
          }
        }
        break;
      }
      case 'text': {
        const text = d.style.text || 'Text';
        const approxW = Math.max(48, text.length * 7.5 + 16);
        const approxH = 24;
        if (
          px >= screenPts[0].x - 4 &&
          px <= screenPts[0].x + approxW &&
          py >= screenPts[0].y - approxH / 2 &&
          py <= screenPts[0].y + approxH / 2
        ) {
          return { drawing: d, handleIndex: null };
        }
        break;
      }
    }
  }

  return null;
}