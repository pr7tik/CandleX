import {
  DEFAULT_INSTRUMENTS,
  getTimeframeConfig,
  type Candle,
  type Timeframe,
} from '@candlex/shared';

const BASE_PRICE_MAP: Record<string, { price: number; volatility: number }> = {
  EUR_USD: { price: 1.0842, volatility: 0.0014 },
  GBP_USD: { price: 1.2675, volatility: 0.0018 },
  USD_JPY: { price: 152.35, volatility: 0.24 },
  AUD_USD: { price: 0.6542, volatility: 0.0012 },
  NZD_USD: { price: 0.5984, volatility: 0.0011 },
  USD_CAD: { price: 1.3895, volatility: 0.0016 },
  USD_CHF: { price: 0.8814, volatility: 0.0013 },
  AUD_CAD: { price: 0.9091, volatility: 0.0014 },
  CAD_JPY: { price: 109.64, volatility: 0.21 },
  EUR_AUD: { price: 1.6572, volatility: 0.0024 },
  EUR_CAD: { price: 1.5065, volatility: 0.0021 },
  EUR_CHF: { price: 0.9556, volatility: 0.0012 },
  EUR_GBP: { price: 0.8554, volatility: 0.001 },
  EUR_JPY: { price: 165.18, volatility: 0.28 },
  EUR_NZD: { price: 1.8118, volatility: 0.0027 },
  GBP_AUD: { price: 1.9375, volatility: 0.0029 },
  GBP_CAD: { price: 1.7612, volatility: 0.0025 },
  GBP_JPY: { price: 193.1, volatility: 0.34 },
  GBP_NZD: { price: 2.1181, volatility: 0.0033 },
  NZD_CAD: { price: 0.8315, volatility: 0.0014 },
  NZD_JPY: { price: 91.17, volatility: 0.19 },
  AUD_JPY: { price: 99.68, volatility: 0.2 },
  AUD_CHF: { price: 0.5766, volatility: 0.0011 },
  AUD_NZD: { price: 1.0932, volatility: 0.0014 },
  CHF_JPY: { price: 172.85, volatility: 0.28 },
  GBP_CHF: { price: 1.1172, volatility: 0.0018 },
  CAD_CHF: { price: 0.6343, volatility: 0.0011 },
  NZD_CHF: { price: 0.5274, volatility: 0.001 },
  USD_SGD: { price: 1.3415, volatility: 0.0015 },
  EUR_SGD: { price: 1.4545, volatility: 0.0018 },
  GBP_SGD: { price: 1.7003, volatility: 0.0022 },
  USD_CNH: { price: 7.2465, volatility: 0.0065 },
  USD_THB: { price: 34.42, volatility: 0.085 },
  USD_MXN: { price: 20.185, volatility: 0.045 },
  USD_HUF: { price: 388.45, volatility: 0.95 },
  USD_ZAR: { price: 18.084, volatility: 0.042 },
  USD_CZK: { price: 23.812, volatility: 0.052 },
  XAU_USD: { price: 2642.5, volatility: 6.5 },
  XAG_USD: { price: 31.24, volatility: 0.22 },
  NAS100_USD: { price: 20840.0, volatility: 68.0 },
  SPX500_USD: { price: 5982.0, volatility: 16.0 },
  US30_USD: { price: 44120.0, volatility: 95.0 },
  DE30_EUR: { price: 19950.0, volatility: 45.0 },
  JP225_USD: { price: 39240.0, volatility: 110.0 },
  UK100_GBP: { price: 8315.0, volatility: 22.0 },
  AU200_AUD: { price: 8425.0, volatility: 21.0 },
  JP225Y_JPY: { price: 39280.0, volatility: 115.0 },
  FR40_EUR: { price: 7340.0, volatility: 24.0 },
  US2000_USD: { price: 2395.5, volatility: 9.5 },
  HK33_HKD: { price: 19680.0, volatility: 85.0 },
  SG30_SGD: { price: 374.5, volatility: 1.4 },
  NL25_EUR: { price: 886.4, volatility: 3.1 },
  CN50_USD: { price: 13240.0, volatility: 48.0 },
  EU50_EUR: { price: 4895.0, volatility: 16.0 },
  ESPIX_EUR: { price: 11790.0, volatility: 34.0 },
  CH20_CHF: { price: 11785.0, volatility: 30.0 },
  CHINAH_HKD: { price: 7065.0, volatility: 32.0 },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundToPrecision(value: number, precision: number): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

/**
 * Deterministic development-only mock candles used strictly when OANDA API
 * credentials are unavailable in `.env`. Never disguised as live market data.
 */
export function generateDevMockCandles(
  instrumentId: string,
  timeframe: Timeframe,
  count = 500,
  toUnixSeconds?: number,
  fromUnixSeconds?: number,
): Candle[] {
  const tf = getTimeframeConfig(timeframe);
  const meta = DEFAULT_INSTRUMENTS.find((item) => item.id === instrumentId);
  const precision = meta?.displayPrecision ?? 5;
  const profile = BASE_PRICE_MAP[instrumentId] ?? { price: 1.0, volatility: 0.002 };

  const tfScale = Math.sqrt(tf.seconds / 3600);
  const stepVol = profile.volatility * Math.max(0.25, Math.min(tfScale, 5));

  const rand = createPrng(hashSeed(`${instrumentId}:${timeframe}`));
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedNow = Math.floor(nowSec / tf.seconds) * tf.seconds;

  let startSec: number;
  let effectiveCount = count;
  if (fromUnixSeconds !== undefined && toUnixSeconds === undefined) {
    startSec = Math.ceil(fromUnixSeconds / tf.seconds) * tf.seconds;
    const maxByNow =
      startSec <= alignedNow ? Math.floor((alignedNow - startSec) / tf.seconds) + 1 : 0;
    effectiveCount = Math.min(count, maxByNow);
  } else {
    const endRef = toUnixSeconds ?? nowSec;
    const alignedEnd = Math.floor(endRef / tf.seconds) * tf.seconds;
    startSec = alignedEnd - (count - 1) * tf.seconds;
  }

  const candles: Candle[] = [];
  let prevClose = profile.price;

  for (let i = 0; i < effectiveCount; i += 1) {
    const time = startSec + i * tf.seconds;
    const wave = Math.sin(i * 0.09) * stepVol * 0.35;
    const drift = (rand() - 0.495) * stepVol * 1.9 + wave;
    const open = roundToPrecision(prevClose, precision);
    const close = roundToPrecision(Math.max(profile.price * 0.25, open + drift), precision);

    const upperWick = rand() * stepVol * 0.85;
    const lowerWick = rand() * stepVol * 0.85;
    const high = roundToPrecision(Math.max(open, close) + upperWick, precision);
    const low = roundToPrecision(Math.max(profile.price * 0.2, Math.min(open, close) - lowerWick), precision);
    const volume = Math.floor(80 + rand() * 480 + (Math.abs(close - open) / (stepVol || 1)) * 140);

    candles.push({
      time,
      open,
      high,
      low,
      close,
      volume,
      complete: time < alignedNow,
    });

    prevClose = close;
  }

  return candles;
}
