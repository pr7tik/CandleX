import type { Candle, Instrument, InstrumentCategory } from '@charting/shared';

export interface OandaRawInstrument {
  name: string;
  type: 'CURRENCY' | 'METAL' | 'CFD' | string;
  displayName: string;
  pipLocation: number;
  displayPrecision: number;
}

export interface OandaRawCandle {
  complete: boolean;
  volume: number;
  time: string;
  mid?: {
    o: string;
    h: string;
    l: string;
    c: string;
  };
}

const CRYPTO_PREFIXES = new Set(['BTC', 'ETH', 'LTC', 'BCH', 'XRP']);
const METAL_PREFIXES = new Set(['XAU', 'XAG', 'XPT', 'XPD']);

export function classifyInstrument(raw: OandaRawInstrument): InstrumentCategory {
  const base = raw.name.split('_')[0] ?? '';
  if (raw.type === 'METAL' || METAL_PREFIXES.has(base)) return 'METALS';
  if (CRYPTO_PREFIXES.has(base)) return 'CRYPTO';
  if (raw.type === 'CURRENCY') return 'FOREX';
  return 'OTHER';
}

export function mapOandaInstrument(raw: OandaRawInstrument): Instrument {
  const precision = Math.max(0, Math.min(8, raw.displayPrecision ?? 5));
  return {
    id: raw.name,
    displayName: raw.displayName || raw.name.replace('_', '/'),
    description: `${raw.displayName || raw.name.replace('_', '/')} (${raw.type})`,
    category: classifyInstrument(raw),
    displayPrecision: precision,
    minMove: Number(Math.pow(10, -precision).toFixed(precision)),
  };
}

export function mapOandaCandle(raw: OandaRawCandle): Candle | null {
  if (!raw.mid) return null;

  const parsedTime = Number(raw.time);
  const time = Number.isFinite(parsedTime)
    ? Math.floor(parsedTime)
    : Math.floor(Date.parse(raw.time) / 1000);

  if (!Number.isFinite(time) || time <= 0) return null;

  return {
    time,
    open: Number(raw.mid.o),
    high: Number(raw.mid.h),
    low: Number(raw.mid.l),
    close: Number(raw.mid.c),
    volume: Number(raw.volume) || 0,
    complete: Boolean(raw.complete),
  };
}