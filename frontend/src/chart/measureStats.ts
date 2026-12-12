import {
  getTimeframeConfig,
  type Candle,
  type DrawingAnchor,
  type Timeframe,
} from '@candlex/shared';

export interface MeasurementStats {
  priceDiff: number;
  pctDiff: number;
  pipsOrPoints: number;
  barsCount: number;
  durationLabel: string;
  totalVolume: number;
  isPositive: boolean;
  priceLine: string;
  barsLine: string;
  volumeLine: string;
}

export function formatCompactVolume(vol: number): string {
  const abs = Math.abs(vol);
  if (abs >= 1_000_000_000) return `${(vol / 1_000_000_000).toFixed(2)} B`;
  if (abs >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)} M`;
  if (abs >= 1_000) return `${(vol / 1_000).toFixed(2)} K`;
  return Math.round(vol).toLocaleString('en-US');
}

export function formatMeasurementDuration(totalSeconds: number): string {
  const abs = Math.max(0, Math.round(totalSeconds));
  if (abs === 0) return '0m';

  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const minutes = Math.floor((abs % 3600) / 60);

  if (days >= 30) {
    const months = Math.floor(days / 30);
    const remDays = days % 30;
    return remDays > 0 ? `${months}mo ${remDays}d` : `${months}mo`;
  }
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${abs}s`;
}

function findNearestCandleIndex(candles: readonly Candle[], timeSec: number): number {
  if (candles.length === 0) return -1;
  let lo = 0;
  let hi = candles.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time === timeSec) return mid;
    if (candles[mid].time < timeSec) lo = mid + 1;
    else hi = mid - 1;
  }
  if (lo <= 0) return 0;
  if (lo >= candles.length) return candles.length - 1;
  return Math.abs(candles[lo].time - timeSec) < Math.abs(timeSec - candles[lo - 1].time)
    ? lo
    : lo - 1;
}

export function computeMeasurementStats(params: {
  anchorA: DrawingAnchor;
  anchorB: DrawingAnchor;
  candles: readonly Candle[];
  timeframe: Timeframe;
  precision: number;
  pipLocation: number;
}): MeasurementStats {
  const { anchorA, anchorB, candles, timeframe, precision, pipLocation } = params;

  const priceDiff = anchorB.price - anchorA.price;
  const isPositive = priceDiff >= 0;
  const pctDiff = anchorA.price !== 0 ? (priceDiff / anchorA.price) * 100 : 0;

  const pipSize = Math.pow(10, pipLocation);
  const pipsOrPoints = pipSize > 0 ? Math.abs(priceDiff) / pipSize : Math.abs(priceDiff);

  const minTime = Math.min(anchorA.time, anchorB.time);
  const maxTime = Math.max(anchorA.time, anchorB.time);
  const tfSeconds = getTimeframeConfig(timeframe).seconds;

  let barsCount = 0;
  let totalVolume = 0;

  if (candles.length >= 2) {
    const first = candles[0].time;
    const last = candles[candles.length - 1].time;
    const idxA =
      anchorA.time >= first && anchorA.time <= last
        ? findNearestCandleIndex(candles, anchorA.time)
        : Math.round((anchorA.time - first) / tfSeconds);
    const idxB =
      anchorB.time >= first && anchorB.time <= last
        ? findNearestCandleIndex(candles, anchorB.time)
        : Math.round((anchorB.time - first) / tfSeconds);
    barsCount = Math.abs(idxB - idxA);

    for (const c of candles) {
      if (c.time >= minTime && c.time <= maxTime) {
        totalVolume += c.volume;
      }
    }
  } else {
    barsCount = Math.round(Math.abs(anchorB.time - anchorA.time) / Math.max(1, tfSeconds));
    if (candles.length === 1 && candles[0].time >= minTime && candles[0].time <= maxTime) {
      totalVolume = candles[0].volume;
    }
  }

  const durationLabel = formatMeasurementDuration(Math.abs(anchorB.time - anchorA.time));
  const sign = priceDiff >= 0 ? '' : '-';
  const absPriceDiff = Math.abs(priceDiff).toFixed(precision);
  const absPct = Math.abs(pctDiff).toFixed(2);
  const pipsFormatted = pipsOrPoints.toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const priceLine = `${sign}${absPriceDiff} (${sign}${absPct}%) ${pipsFormatted}`;
  const barsLine = `${barsCount} ${barsCount === 1 ? 'bar' : 'bars'}, ${durationLabel}`;
  const volumeLine = `Vol ${formatCompactVolume(totalVolume)}`;

  return {
    priceDiff,
    pctDiff,
    pipsOrPoints,
    barsCount,
    durationLabel,
    totalVolume,
    isPositive,
    priceLine,
    barsLine,
    volumeLine,
  };
}
