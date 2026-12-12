import {
  getTimeframeConfig,
  normalizeInstrumentId,
  type Candle,
  type CandlesResponse,
  type MarketDataSource,
  type OandaGranularity,
  type PriceQuote,
  type Timeframe,
} from '@candlex/shared';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateDevMockCandles } from './mockData.js';
import { oandaClient, type OandaCandleRaw, type OandaCandlestickSide } from './oandaClient.js';

const MAX_CACHE_ENTRIES = 120;

const TTL_BY_GRANULARITY_MS: Record<OandaGranularity, number> = {
  M1: 10_000,
  M5: 20_000,
  M15: 30_000,
  M30: 45_000,
  H1: 60_000,
  H4: 120_000,
  D: 300_000,
  W: 300_000,
  M: 300_000,
};

interface CacheEntry {
  expiresAt: number;
  payload: CandlesResponse;
}

const candleCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<CandlesResponse>>();

function parseOandaTimestamp(rawTime: string): number {
  const numeric = Number(rawTime);
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.floor(numeric);
  }
  const parsedMs = Date.parse(rawTime);
  if (Number.isFinite(parsedMs)) {
    return Math.floor(parsedMs / 1000);
  }
  throw new AppError(`Invalid OANDA candle timestamp: ${rawTime}`, 502);
}

function resolvePriceSide(raw: OandaCandleRaw): OandaCandlestickSide | null {
  if (raw.mid) return raw.mid;
  if (raw.bid && raw.ask) {
    return {
      o: String((Number(raw.bid.o) + Number(raw.ask.o)) / 2),
      h: String((Number(raw.bid.h) + Number(raw.ask.h)) / 2),
      l: String((Number(raw.bid.l) + Number(raw.ask.l)) / 2),
      c: String((Number(raw.bid.c) + Number(raw.ask.c)) / 2),
    };
  }
  return raw.bid ?? raw.ask ?? null;
}

export function normalizeOandaCandles(rawCandles: OandaCandleRaw[]): {
  candles: Candle[];
  latestQuote: PriceQuote | null;
} {
  const deduped = new Map<number, Candle>();
  let latestRawWithBidAsk: { time: number; raw: OandaCandleRaw } | null = null;

  for (const item of rawCandles) {
    const side = resolvePriceSide(item);
    if (!side) continue;

    const time = parseOandaTimestamp(item.time);
    const open = Number(side.o);
    const high = Number(side.h);
    const low = Number(side.l);
    const close = Number(side.c);

    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close)
    ) {
      continue;
    }

    deduped.set(time, {
      time,
      open,
      high,
      low,
      close,
      volume: Number.isFinite(item.volume) ? item.volume : 0,
      complete: Boolean(item.complete),
    });

    if (item.bid && item.ask && (!latestRawWithBidAsk || time >= latestRawWithBidAsk.time)) {
      latestRawWithBidAsk = { time, raw: item };
    }
  }

  const candles = Array.from(deduped.values()).sort((a, b) => a.time - b.time);

  let latestQuote: PriceQuote | null = null;
  if (latestRawWithBidAsk?.raw.bid && latestRawWithBidAsk?.raw.ask) {
    const bid = Number(latestRawWithBidAsk.raw.bid.c);
    const ask = Number(latestRawWithBidAsk.raw.ask.c);
    if (Number.isFinite(bid) && Number.isFinite(ask)) {
      const mid = (bid + ask) / 2;
      latestQuote = {
        instrument: '',
        bid,
        ask,
        mid,
        spread: Math.max(0, ask - bid),
        time: new Date(latestRawWithBidAsk.time * 1000).toISOString(),
      };
    }
  }

  return { candles, latestQuote };
}

function setCachedEntry(key: string, payload: CandlesResponse, ttlMs: number): void {
  if (candleCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = candleCache.keys().next().value;
    if (oldestKey !== undefined) {
      candleCache.delete(oldestKey);
    }
  }
  candleCache.set(key, {
    expiresAt: Date.now() + ttlMs,
    payload,
  });
}

export interface GetHistoricalCandlesInput {
  instrument: string;
  timeframe: Timeframe;
  count?: number;
  to?: number;
  from?: number;
}

export async function getHistoricalCandles(
  input: GetHistoricalCandlesInput,
): Promise<CandlesResponse> {
  const instrument = normalizeInstrumentId(input.instrument);
  const tf = getTimeframeConfig(input.timeframe);
  const count = Math.max(1, Math.min(input.count ?? 500, 5000));
  const cacheKey = `${instrument}:${tf.granularity}:${count}:${input.from ?? 'none'}:${input.to ?? 'latest'}`;

  const existing = candleCache.get(cacheKey);
  if (existing && existing.expiresAt > Date.now()) {
    return {
      ...existing.payload,
      cached: true,
    };
  }

  const pending = inFlightRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const promise = (async (): Promise<CandlesResponse> => {
    const ttlMs = TTL_BY_GRANULARITY_MS[tf.granularity];

    if (!env.oandaConfigured) {
      const candles = generateDevMockCandles(instrument, tf.id, count, input.to, input.from);
      const payload: CandlesResponse = {
        instrument,
        timeframe: tf.id,
        granularity: tf.granularity,
        candles,
        latestQuote: null,
        source: 'mock',
        cached: false,
        fetchedAt: new Date().toISOString(),
      };
      setCachedEntry(cacheKey, payload, ttlMs);
      return payload;
    }

    const oandaRes = await oandaClient.getInstrumentCandles(instrument, {
      granularity: tf.granularity,
      count,
      price: 'MBA',
      to: input.to,
      from: input.from,
    });

    const { candles, latestQuote } = normalizeOandaCandles(oandaRes.candles);
    if (latestQuote) {
      latestQuote.instrument = instrument;
    }

    const source: MarketDataSource = env.OANDA_ENV === 'live' ? 'oanda-live' : 'oanda-practice';
    const payload: CandlesResponse = {
      instrument,
      timeframe: tf.id,
      granularity: tf.granularity,
      candles,
      latestQuote,
      source,
      cached: false,
      fetchedAt: new Date().toISOString(),
    };

    setCachedEntry(cacheKey, payload, ttlMs);
    return payload;
  })();

  inFlightRequests.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

export function clearHistoricalCache(): void {
  candleCache.clear();
}

export function invalidateHistoricalCache(
  instrument: string,
  granularity: OandaGranularity,
): void {
  const prefix = `${normalizeInstrumentId(instrument)}:${granularity}:`;
  for (const key of candleCache.keys()) {
    if (key.startsWith(prefix)) {
      candleCache.delete(key);
    }
  }
}
