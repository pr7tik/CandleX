export interface PriceVisibleRange {
  from: number;
  to: number;
}

/**
 * Computes a vertically zoomed price range around the midpoint of `range`
 * from a mouse wheel event without altering the horizontal time axis.
 *
 * - Scrolling up (`deltaY < 0`): narrows price span (stretches candles taller)
 * - Scrolling down (`deltaY > 0`): widens price span (compresses candles shorter)
 */
export function computeZoomedPriceRange(
  range: PriceVisibleRange,
  deltaY: number,
  deltaMode: number = 0,
  isLogarithmic: boolean = false,
): PriceVisibleRange | null {
  if (
    !Number.isFinite(range.from) ||
    !Number.isFinite(range.to) ||
    !Number.isFinite(deltaY) ||
    deltaY === 0
  ) {
    return null;
  }

  const span = range.to - range.from;
  if (span <= 0) return null;

  const rawDelta = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 200 : deltaY;
  const clampedDelta = Math.max(-160, Math.min(160, rawDelta));
  const factor = Math.exp(clampedDelta * 0.0011);

  if (isLogarithmic && range.from > 0 && range.to > 0) {
    const logFrom = Math.log(range.from);
    const logTo = Math.log(range.to);
    const logMid = (logFrom + logTo) / 2;
    const logHalf = Math.max(1e-6, Math.min(6, ((logTo - logFrom) / 2) * factor));
    return {
      from: Math.exp(logMid - logHalf),
      to: Math.exp(logMid + logHalf),
    };
  }

  const mid = (range.from + range.to) / 2;
  const midAbs = Math.max(Math.abs(mid), 1e-6);
  const minSpan = Math.max(1e-7, midAbs * 1e-5);
  const maxSpan = Math.max(1, midAbs * 50);
  const nextHalf = Math.max(minSpan / 2, Math.min(maxSpan / 2, (span / 2) * factor));

  return {
    from: mid - nextHalf,
    to: mid + nextHalf,
  };
}

/**
 * Computes a horizontally zoomed logical bar range anchored under `cursorX`
 * at reduced (50%) intensity compared to Lightweight Charts' default 10%/tick wheel zoom.
 */
export function computeZoomedLogicalRange(
  range: PriceVisibleRange,
  cursorX: number,
  plotWidth: number,
  deltaY: number,
  deltaMode: number = 0,
): PriceVisibleRange | null {
  if (
    !Number.isFinite(range.from) ||
    !Number.isFinite(range.to) ||
    !Number.isFinite(deltaY) ||
    deltaY === 0 ||
    plotWidth <= 0
  ) {
    return null;
  }

  const span = range.to - range.from;
  if (span <= 0) return null;

  const rawDelta = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 200 : deltaY;
  const normalized = Math.sign(rawDelta) * Math.min(1, Math.abs(rawDelta) / 100);
  // Lightweight Charts defaults to zoomScale up to +-1 (+-10% bar spacing); halve to +-5%
  const zoomScale = -normalized * 0.5;
  const barSpacingFactor = Math.max(0.5, 1 + zoomScale / 10);
  const nextSpan = Math.max(8, Math.min(5000, span / barSpacingFactor));

  const t = Math.max(0, Math.min(1, cursorX / plotWidth));
  const anchor = range.from + t * span;

  return {
    from: anchor - t * nextSpan,
    to: anchor + (1 - t) * nextSpan,
  };
}
