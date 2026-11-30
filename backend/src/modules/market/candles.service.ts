
import {
  TIMEFRAME_MAP,
  type Candle,
  type Timeframe,
} from '@charting/shared';

import { oandaConfigured } from '../../config/env.js';
import { oandaClient } from '../oanda/oanda.client.js';
import { mapOandaCandle } from '../oanda/oanda.mapper.js';
import { getMockCandles } from '../oanda/mock.provider.js';

interface CacheEntry {
  candles: Candle[];
  expiresAt: number;
}

const CACHE_TTL_MS = 15_000;
const MAX_CACHE_ENTRIES = 100;

class CandlesService {
  private readonly cache = new Map<string, CacheEntry>();

  public async getHistoricalCandles(
    instrument: string,
    timeframe: Timeframe,
    count = 500,
    to?: number,
    bypassCache = false,
  ): Promise<Candle[]> {
    const key = `${instrument}:${timeframe}:${count}:${to ?? 'latest'}`;

    const now = Date.now();

    // Skip cache lookup when fresh authoritative data is requested.
    if (!bypassCache) {
      const hit = this.cache.get(key);

      if (hit && hit.expiresAt > now) {
        return hit.candles;
      }
    }

    let candles: Candle[];

    if (!oandaConfigured) {
      candles = getMockCandles(instrument, timeframe, count, to);
    } else {
      const granularity = TIMEFRAME_MAP[timeframe].oandaGranularity;

      const raw = await oandaClient.getCandles({
        instrument,
        granularity,
        count,
        to,
      });

      const byTime = new Map<number, Candle>();

      for (const item of raw) {
        const mapped = mapOandaCandle(item);

        if (mapped) {
          byTime.set(mapped.time, mapped);
        }
      }

      candles = Array.from(byTime.values()).sort(
        (a, b) => a.time - b.time
      );
    }

    // Maintain the maximum cache size.
    if (
      !this.cache.has(key) &&
      this.cache.size >= MAX_CACHE_ENTRIES
    ) {
      const firstKey = this.cache.keys().next().value;

      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }

    // Cache fresh results, including bypassed requests.
    this.cache.set(key, {
      candles,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return candles;
  }
}

export const candlesService = new CandlesService();
