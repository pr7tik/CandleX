import {
  CORE_INSTRUMENT_MAP,
  CORE_INSTRUMENTS,
  TIMEFRAME_MAP,
  type Candle,
  type Instrument,
  type Timeframe,
} from '@charting/shared';

const BASE_PRICES: Record<string, { price: number; vol: number; tickVol: number }> = {
  EUR_USD: { price: 1.0842, vol: 0.0014, tickVol: 1850 },
  GBP_USD: { price: 1.2695, vol: 0.0018, tickVol: 2100 },
  USD_JPY: { price: 151.45, vol: 0.24, tickVol: 2450 },
  AUD_USD: { price: 0.6548, vol: 0.0012, tickVol: 1320 },
  NZD_USD: { price: 0.6024, vol: 0.0011, tickVol: 980 },
  USD_CAD: { price: 1.3685, vol: 0.0015, tickVol: 1410 },
  USD_CHF: { price: 0.8924, vol: 0.0013, tickVol: 1290 },
  XAU_USD: { price: 2685.5, vol: 6.8, tickVol: 3900 },
  XAG_USD: { price: 31.42, vol: 0.18, tickVol: 1950 },
  BTC_USD: { price: 92450.0, vol: 420.0, tickVol: 5100 },
  ETH_USD: { price: 3320.0, vol: 24.5, tickVol: 4200 },
};

function createRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getMockInstruments(): Instrument[] {
  return [...CORE_INSTRUMENTS];
}

export function getMockCandles(
  instrumentId: string,
  timeframe: Timeframe,
  count: number,
  to?: number,
): Candle[] {
  const inst = CORE_INSTRUMENT_MAP[instrumentId] ?? CORE_INSTRUMENT_MAP.EUR_USD;
  const profile = BASE_PRICES[inst.id] ?? BASE_PRICES.EUR_USD;
  const step = TIMEFRAME_MAP[timeframe].seconds;
  const tfScale = Math.sqrt(step / 3600);
  const stepVol = profile.vol * Math.max(0.22, tfScale);
  const rng = createRng(`${inst.id}:${timeframe}:mock`);

  const nowSec = to ?? Math.floor(Date.now() / 1000);
  const endTime = Math.floor(nowSec / step) * step;
  const startTime = endTime - (count - 1) * step;
  const factor = Math.pow(10, inst.displayPrecision);
  const round = (v: number) => Math.round(v * factor) / factor;

  const candles: Candle[] = [];
  let prevClose = profile.price;

  for (let i = 0; i < count; i++) {
    const time = startTime + i * step;
    const open = prevClose;
    const delta = (rng() + rng() - 1) * stepVol + (profile.price - prevClose) * 0.015;
    const close = round(Math.max(inst.minMove * 10, open + delta));
    const high = round(Math.max(open, close) + Math.abs(rng() * rng()) * stepVol * 0.8);
    const low = round(Math.max(inst.minMove, Math.min(open, close) - Math.abs(rng() * rng()) * stepVol * 0.8));

    candles.push({
      time,
      open: round(open),
      high,
      low,
      close,
      volume: Math.max(10, Math.round(profile.tickVol * tfScale * (0.5 + rng()))),
      complete: i < count - 1,
    });

    prevClose = close;
  }

  return candles;
}