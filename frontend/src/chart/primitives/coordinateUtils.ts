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

export function getBarCloseTimeSec(
  candles: readonly Candle[],
  index: number,
  timeframe: Timeframe,
): number {
  const barTime = candles[index].time;
  if (timeframe === '1M') {
    if (index + 1 < candles.length && candles[index + 1].time - barTime <= 35 * 86400) {
      return candles[index + 1].time;
    }
    const raw = new Date(barTime * 1000);
    // Shift +4h so OANDA's 17:00 NY (21:00/22:00 UTC) monthly open maps to its session month
    const session = new Date(barTime * 1000 + 4 * 3600_000);
    const nextMonthUtcMs = Date.UTC(
      session.getUTCFullYear(),
      session.getUTCMonth() + 1,
      1,
      0,
      0,
      0,
    );
    const rolloverOffsetMs = raw.getUTCHours() >= 20 ? (24 - raw.getUTCHours()) * 3600_000 : 0;
    return Math.floor((nextMonthUtcMs - rolloverOffsetMs) / 1000);
  }

  const tfSec = getTimeframeConfig(timeframe).seconds || 60;
  const nominalClose = barTime + tfSec;
  return index + 1 < candles.length
    ? Math.min(candles[index + 1].time, nominalClose)
    : nominalClose;
}

export function timeToLogical(
  timeSec: number,
  candles: readonly Candle[],
  timeframe: Timeframe,
): number | null {
  if (candles.length === 0) return null;
  const tfSec = getTimeframeConfig(timeframe).seconds || 60;
  const isFourHour = tfSec === 14400; // 4h snaps to containing bar center
  const isDailyOrAbove = tfSec >= 86400; // 1D, 1W, 1M preserve sub-bar offset inside candle body
  const first = candles[0];
  const lastIdx = candles.length - 1;
  const last = candles[lastIdx];

  if (timeSec < first.time) {
    return (timeSec - first.time) / tfSec;
  }
  if (timeSec === first.time) {
    return 0;
  }
  if (timeSec >= last.time) {
    const lastClose = getBarCloseTimeSec(candles, lastIdx, timeframe);
    if (timeSec < lastClose) {
      if (isFourHour) {
        return lastIdx;
      }
      if (isDailyOrAbove) {
        const span = Math.max(1, lastClose - last.time);
        return lastIdx + ((timeSec - last.time) / span) * 0.42;
      }
    }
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
  if (timeSec === left.time) return lo;
  if (timeSec === right.time) return hi;
  if (right.time === left.time) return lo;

  if (isFourHour) {
    const barClose = getBarCloseTimeSec(candles, lo, timeframe);
    if (timeSec < barClose) {
      return lo;
    }
    // Weekend / holiday gap after barClose: stay anchored close to the closing bar
    const gapSpan = right.time - barClose;
    return gapSpan > 0 ? lo + ((timeSec - barClose) / gapSpan) * 0.5 : lo;
  }

  if (isDailyOrAbove) {
    const barClose = getBarCloseTimeSec(candles, lo, timeframe);
    if (timeSec < barClose) {
      const span = Math.max(1, barClose - left.time);
      return lo + ((timeSec - left.time) / span) * 0.42;
    }
    const gapSpan = right.time - barClose;
    return gapSpan > 0 ? lo + 0.42 + ((timeSec - barClose) / gapSpan) * 0.08 : lo + 0.42;
  }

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
  if (candles.length === 0) return null;

  const timeScale = chart.timeScale();
  const direct = timeScale.timeToCoordinate(timeSec as UTCTimestamp);
  if (direct !== null) {
    return direct;
  }

  const logical = timeToLogical(timeSec, candles, timeframe);
  if (logical === null) return null;

  // Lightweight Charts' logicalToCoordinate returns 0 (not null) for non-integer logical
  // indices. Query integer bar indices and interpolate sub-bar positions linearly.
  const lo = Math.floor(logical);
  const frac = logical - lo;
  const x0 = timeScale.logicalToCoordinate(lo as Logical);
  if (x0 !== null) {
    if (frac === 0) {
      return x0;
    }
    const x1 = timeScale.logicalToCoordinate((lo + 1) as Logical);
    if (x1 !== null) {
      return x0 + frac * (x1 - x0);
    }
    const barSpacing = timeScale.options().barSpacing || 8;
    return x0 + frac * barSpacing;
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

export interface RectangleEdgeMap {
  leftIdx: 0 | 1;
  rightIdx: 0 | 1;
  topIdx: 0 | 1;
  bottomIdx: 0 | 1;
}

/**
 * Returns the 8 TradingView-style resize handles for a rectangle:
 * 0..3 = corners (TL, TR, BR, BL), 4..7 = edge midpoints (TC, RC, BC, LC).
 */
export function getRectangleHandleScreenPoints(
  p0: ScreenPoint,
  p1: ScreenPoint,
): ScreenPoint[] {
  const left = Math.min(p0.x, p1.x);
  const right = Math.max(p0.x, p1.x);
  const top = Math.min(p0.y, p1.y);
  const bottom = Math.max(p0.y, p1.y);
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;

  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
    { x: midX, y: top },
    { x: right, y: midY },
    { x: midX, y: bottom },
    { x: left, y: midY },
  ];
}

export function applyRectangleHandleDrag(
  initialAnchors: readonly DrawingAnchor[],
  handleIndex: number,
  newAnchor: DrawingAnchor,
  edges: RectangleEdgeMap,
): DrawingAnchor[] {
  const next = initialAnchors.map((a) => ({ ...a }));
  if (next.length < 2) return next;

  // Corners (0..3) move both time and price; edge midpoints (4..7) move a single axis.
  if (handleIndex === 0 || handleIndex === 3 || handleIndex === 7) {
    next[edges.leftIdx] = { ...next[edges.leftIdx], time: newAnchor.time };
  }
  if (handleIndex === 1 || handleIndex === 2 || handleIndex === 5) {
    next[edges.rightIdx] = { ...next[edges.rightIdx], time: newAnchor.time };
  }
  if (handleIndex === 0 || handleIndex === 1 || handleIndex === 4) {
    next[edges.topIdx] = { ...next[edges.topIdx], price: newAnchor.price };
  }
  if (handleIndex === 2 || handleIndex === 3 || handleIndex === 6) {
    next[edges.bottomIdx] = { ...next[edges.bottomIdx], price: newAnchor.price };
  }

  return next;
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
    case 'path':
    case 'polyline': {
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

    case 'arrow_mark_up':
    case 'arrow_mark_down': {
      const p = points[0];
      const cy = drawing.toolType === 'arrow_mark_up' ? p.y + 9 : p.y - 9;
      return Math.hypot(px - p.x, py - cy) <= tolerance + 8;
    }

    case 'rotated_rectangle': {
      if (points.length < 3) return false;
      const p0 = points[0];
      const p1 = points[1];
      const p2 = points[2];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) return Math.hypot(px - p0.x, py - p0.y) <= tolerance;
      const nx = -dy / len;
      const ny = dx / len;
      const h = (p2.x - p0.x) * nx + (p2.y - p0.y) * ny;
      const corners: ScreenPoint[] = [
        p0,
        p1,
        { x: p1.x + nx * h, y: p1.y + ny * h },
        { x: p0.x + nx * h, y: p0.y + ny * h },
      ];
      for (let i = 0; i < 4; i += 1) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        if (distanceToSegment(px, py, a.x, a.y, b.x, b.y) <= tolerance) return true;
      }
      // Interior check using projections
      const uProj = ((px - p0.x) * dx + (py - p0.y) * dy) / len;
      const nProj = (px - p0.x) * nx + (py - p0.y) * ny;
      const minH = Math.min(0, h);
      const maxH = Math.max(0, h);
      return uProj >= -tolerance && uProj <= len + tolerance && nProj >= minH - tolerance && nProj <= maxH + tolerance;
    }

    case 'triangle': {
      if (points.length < 3) return false;
      for (let i = 0; i < 3; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % 3];
        if (distanceToSegment(px, py, a.x, a.y, b.x, b.y) <= tolerance) return true;
      }
      const [a, b, c] = points;
      const sign = (p1: ScreenPoint, p2: ScreenPoint, p3: ScreenPoint) =>
        (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
      const pt = { x: px, y: py };
      const d1 = sign(pt, a, b);
      const d2 = sign(pt, b, c);
      const d3 = sign(pt, c, a);
      const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
      const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
      return !(hasNeg && hasPos);
    }

    case 'arc':
    case 'curve': {
      if (points.length < 2) return false;
      const p0 = points[0];
      const p1 = points[1];
      const mid = points[2] ?? { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      const ctrl = { x: 2 * mid.x - 0.5 * (p0.x + p1.x), y: 2 * mid.y - 0.5 * (p0.y + p1.y) };
      let prev = p0;
      for (let i = 1; i <= 20; i += 1) {
        const t = i / 20;
        const mt = 1 - t;
        const curr = {
          x: mt * mt * p0.x + 2 * mt * t * ctrl.x + t * t * p1.x,
          y: mt * mt * p0.y + 2 * mt * t * ctrl.y + t * t * p1.y,
        };
        if (distanceToSegment(px, py, prev.x, prev.y, curr.x, curr.y) <= tolerance + 2) return true;
        prev = curr;
      }
      return false;
    }

    case 'double_curve': {
      if (points.length < 2) return false;
      const p0 = points[0];
      const p3 = points[points.length - 1];
      const c1 = points.length >= 4 ? points[1] : p0;
      const c2 = points.length >= 4 ? points[2] : p3;
      let prev = p0;
      for (let i = 1; i <= 24; i += 1) {
        const t = i / 24;
        const mt = 1 - t;
        const curr = {
          x: mt ** 3 * p0.x + 3 * mt ** 2 * t * c1.x + 3 * mt * t ** 2 * c2.x + t ** 3 * p3.x,
          y: mt ** 3 * p0.y + 3 * mt ** 2 * t * c1.y + 3 * mt * t ** 2 * c2.y + t ** 3 * p3.y,
        };
        if (distanceToSegment(px, py, prev.x, prev.y, curr.x, curr.y) <= tolerance + 2) return true;
        prev = curr;
      }
      return false;
    }

    case 'vertical_line': {
      return Math.abs(px - points[0].x) <= tolerance;
    }

    case 'horizontal_line': {
      return Math.abs(py - points[0].y) <= tolerance;
    }

    case 'horizontal_ray': {
      return px >= points[0].x - tolerance && Math.abs(py - points[0].y) <= tolerance;
    }

    case 'crossline': {
      return Math.abs(px - points[0].x) <= tolerance || Math.abs(py - points[0].y) <= tolerance;
    }

    case 'info_line':
    case 'trend_angle': {
      if (points.length < 2) return false;
      return distanceToSegment(px, py, points[0].x, points[0].y, points[1].x, points[1].y) <= tolerance;
    }

    case 'ray': {
      if (points.length < 2) return false;
      const dx = points[1].x - points[0].x;
      const dy = points[1].y - points[0].y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) return Math.hypot(px - points[0].x, py - points[0].y) <= tolerance;
      const reach =
        Math.max(Math.abs(points[0].x), Math.abs(points[0].x - paneWidth), Math.abs(points[0].y)) +
        Math.max(paneWidth, 2000) * 2;
      const scale = reach / len;
      return distanceToSegment(px, py, points[0].x, points[0].y, points[0].x + dx * scale, points[0].y + dy * scale) <= tolerance;
    }

    case 'extended_line': {
      if (points.length < 2) return false;
      const dx = points[1].x - points[0].x;
      const dy = points[1].y - points[0].y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) return Math.hypot(px - points[0].x, py - points[0].y) <= tolerance;
      const reach =
        Math.max(Math.abs(points[0].x), Math.abs(points[0].x - paneWidth), Math.abs(points[0].y)) +
        Math.max(paneWidth, 2000) * 2;
      const scale = reach / len;
      return distanceToSegment(
        px,
        py,
        points[0].x - dx * scale,
        points[0].y - dy * scale,
        points[0].x + dx * scale,
        points[0].y + dy * scale,
      ) <= tolerance;
    }

    case 'parallel_channel': {
      if (points.length < 2) return false;
      const [p0, p1] = points;
      const p2 = points[2] ?? p1;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const offsetY = p2.y - (p0.y + (dx !== 0 ? ((p2.x - p0.x) / dx) * dy : 0));
      return (
        distanceToSegment(px, py, p0.x, p0.y, p1.x, p1.y) <= tolerance ||
        distanceToSegment(px, py, p0.x, p0.y + offsetY, p1.x, p1.y + offsetY) <= tolerance
      );
    }

    case 'regression_trend': {
      if (points.length < 2) return false;
      const [p0, p1] = points;
      const band = Math.max(18, Math.abs(p1.y - p0.y) * 0.25 + 16);
      return (
        distanceToSegment(px, py, p0.x, p0.y, p1.x, p1.y) <= tolerance ||
        distanceToSegment(px, py, p0.x, p0.y - band, p1.x, p1.y - band) <= tolerance ||
        distanceToSegment(px, py, p0.x, p0.y + band, p1.x, p1.y + band) <= tolerance
      );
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
