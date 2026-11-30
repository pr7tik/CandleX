import {
  CORE_INSTRUMENT_MAP,
  TIMEFRAME_MAP,
  type Candle,
  type Timeframe,
} from '@charting/shared';

interface SeedProfile {
  basePrice: number;
  volatility: number;
  baseTickVolume: number;
}

const INSTRUMENT_PROFILES: Record<string, SeedProfile> = {
  EUR_USD: { basePrice: 1.0842, volatility: 0.0014, baseTickVolume: 1850 },
  GBP_USD: { basePrice: 1.2695, volatility: 0.0018, baseTickVolume: 2100 },
  USD_JPY: { basePrice: 151.45, volatility: 0.24, baseTickVolume: 2450 },
  AUD_USD: { basePrice: 0.6548, volatility: 0.0012, baseTickVolume: 1320 },
  NZD_USD: { basePrice: 0.6024, volatility: 0.0011, baseTickVolume: 980 },
  USD_CAD: { basePrice: 1.3685, volatility: 0.0015, baseTickVolume: 1410 },
  USD_CHF: { basePrice: 0.8924, volatility: 0.0013, baseTickVolume: 1290 },
  XAU_USD: { basePrice: 2685.5, volatility: 6.8, baseTickVolume: 3900 },
  XAG_USD: { basePrice: 31.42, volatility: 0.18, baseTickVolume: 1950 },
  BTC_USD: { basePrice: 92450.0, volatility: 420.0, baseTickVolume: 5100 },
  ETH_USD: { basePrice: 3320.0, volatility: 24.5, baseTickVolume: 4200 },
};

/** Deterministic Mulberry32 PRNG so sample candles remain stable per symbol/timeframe */
function createSeededRng(seedString: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seedString.length; i++) {
    hash ^= seedString.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundToPrecision(value: number, precision: number): number {
  const factor = Math.pow(10, precision);
  return Math.round(value * factor) / factor;
}

/**
 * Generates ascending UTC-second sample candles for Phase 1 UI testing.
 * Replaced by real OANDA REST candles in Phase 2.
 */
export function generateSampleCandles(
  instrumentId: string,
  timeframe: Timeframe,
  count = 300,
): Candle[] {
  const instrument = CORE_INSTRUMENT_MAP[instrumentId] ?? CORE_INSTRUMENT_MAP.EUR_USD;
  const profile = INSTRUMENT_PROFILES[instrument.id] ?? INSTRUMENT_PROFILES.EUR_USD;
  const stepSeconds = TIMEFRAME_MAP[timeframe].seconds;

  // Scale candle range smoothly with sqrt of timeframe duration relative to 1h
  const tfScale = Math.sqrt(stepSeconds / 3600);
  const stepVolatility = profile.volatility * Math.max(0.22, tfScale);

  const rng = createSeededRng(`${instrument.id}:${timeframe}:phase1`);

  // Anchor to a fixed deterministic UTC boundary rounded to stepSeconds
  const anchorEpochSec = Math.floor(Date.UTC(2026, 10, 29, 18, 0, 0) / 1000);
  const endTime = Math.floor(anchorEpochSec / stepSeconds) * stepSeconds;
  const startTime = endTime - (count - 1) * stepSeconds;

  const candles: Candle[] = [];
  let prevClose = profile.basePrice;
  let drift = 0;

  for (let i = 0; i < count; i++) {
    const time = startTime + i * stepSeconds;

    // Gentle mean-reverting regime drift for realistic swings
    const meanPull = (profile.basePrice - prevClose) * 0.015;
    drift = drift * 0.85 + (rng() - 0.5) * stepVolatility * 0.35;

    const shock = (rng() + rng() + rng() - 1.5) * stepVolatility;
    const open = prevClose;
    const rawClose = Math.max(instrument.minMove * 10, open + shock + drift + meanPull);

    const upperWick = Math.abs(rng() * rng()) * stepVolatility * 0.9;
    const lowerWick = Math.abs(rng() * rng()) * stepVolatility * 0.9;

    const high = Math.max(open, rawClose) + upperWick;
    const low = Math.max(instrument.minMove, Math.min(open, rawClose) - lowerWick);

    const p = instrument.displayPrecision;
    const roundedOpen = roundToPrecision(open, p);
    const roundedClose = roundToPrecision(rawClose, p);
    const roundedHigh = roundToPrecision(Math.max(high, roundedOpen, roundedClose), p);
    const roundedLow = roundToPrecision(Math.min(low, roundedOpen, roundedClose), p);

    const rangeFactor = 1 + Math.abs(roundedClose - roundedOpen) / (stepVolatility || 1);
    const volume = Math.max(
      12,
      Math.round(profile.baseTickVolume * tfScale * (0.45 + rng() * 0.9) * rangeFactor),
    );

    candles.push({
      time,
      open: roundedOpen,
      high: roundedHigh,
      low: roundedLow,
      close: roundedClose,
      volume,
      complete: i < count - 1,
    });

    prevClose = roundedClose;
  }

  return candles;
}

export interface WatchlistQuoteRow {
  instrumentId: string;
  displayName: string;
  category: string;
  precision: number;
  lastPrice: number;
  change: number;
  changePercent: number;
}

/** Builds deterministic sample watchlist rows from the latest two 1D sample candles */
export function buildSampleWatchlistQuotes(instrumentIds: string[]): WatchlistQuoteRow[] {
  return instrumentIds.map((id) => {
    const inst = CORE_INSTRUMENT_MAP[id];
    const bars = generateSampleCandles(id, '1D', 30);
    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2];
    const change = last.close - prev.close;
    const changePercent = prev.close !== 0 ? (change / prev.close) * 100 : 0;

    return {
      instrumentId: inst.id,
      displayName: inst.displayName,
      category: inst.category,
      precision: inst.displayPrecision,
      lastPrice: last.close,
      change,
      changePercent,
    };
  });
}