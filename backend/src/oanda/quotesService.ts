import {
  normalizeInstrumentId,
  type MarketDataSource,
  type PriceQuote,
  type QuotesResponse,
  type WatchlistQuote,
} from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getHistoricalCandles } from './historicalService.js';
import { getAvailableInstruments } from './instrumentService.js';
import { oandaClient } from './oandaClient.js';
import { parseOandaPriceSnapshot } from './pricingStream.js';

export type LiveQuoteLookup = (instrument: string) => PriceQuote | undefined;

export async function getBatchWatchlistQuotes(
  rawInstruments: string[],
  getLiveQuote?: LiveQuoteLookup,
): Promise<QuotesResponse> {
  const normalizedList = Array.from(
    new Set(rawInstruments.map((item) => normalizeInstrumentId(item)).filter(Boolean)),
  ).slice(0, 50);

  const catalog = await getAvailableInstruments();
  const availableSet = new Set(catalog.instruments.map((inst) => inst.id));
  const validInstruments = normalizedList.filter((id) => availableSet.has(id));

  const pricingPromise: Promise<Map<string, PriceQuote>> =
    env.oandaConfigured && validInstruments.length > 0
      ? oandaClient
          .getAccountPricing(validInstruments)
          .then((res) => {
            const map = new Map<string, PriceQuote>();
            for (const item of res.prices ?? []) {
              const parsed = parseOandaPriceSnapshot(item);
              if (parsed) {
                map.set(parsed.quote.instrument, parsed.quote);
              }
            }
            return map;
          })
          .catch((err) => {
            logger.warn('Failed to fetch OANDA batch pricing snapshot', {
              message: err instanceof Error ? err.message : 'Unknown error',
            });
            return new Map<string, PriceQuote>();
          })
      : Promise.resolve(new Map<string, PriceQuote>());

  const [pricingMap, historyResults] = await Promise.all([
    pricingPromise,
    Promise.allSettled(
      validInstruments.map((instrument) =>
        getHistoricalCandles({
          instrument,
          timeframe: '1D',
          count: 2,
        }).then((history) => ({ instrument, history })),
      ),
    ),
  ]);

  const quotes: WatchlistQuote[] = [];
  for (const res of historyResults) {
    if (res.status !== 'fulfilled') continue;
    const { instrument, history } = res.value;
    if (history.candles.length === 0) continue;

    const latestBar = history.candles[history.candles.length - 1];
    const prevBar = history.candles.length >= 2 ? history.candles[history.candles.length - 2] : null;
    const prevClose = prevBar ? prevBar.close : latestBar.open;

    const streamed = getLiveQuote?.(instrument);
    const snapshot = pricingMap.get(instrument);
    const live = streamed ?? snapshot;
    const tradeable = streamed?.tradeable ?? snapshot?.tradeable;

    const price = live ? live.mid : latestBar.close;
    const change = price - prevClose;
    const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

    quotes.push({
      instrument,
      price,
      prevClose,
      change,
      changePercent,
      bid: live?.bid ?? history.latestQuote?.bid,
      ask: live?.ask ?? history.latestQuote?.ask,
      spread: live?.spread ?? history.latestQuote?.spread,
      time: live?.time ?? history.latestQuote?.time ?? new Date(latestBar.time * 1000).toISOString(),
      ...(tradeable !== undefined ? { tradeable } : {}),
    });
  }

  const source: MarketDataSource = env.oandaConfigured
    ? env.OANDA_ENV === 'live'
      ? 'oanda-live'
      : 'oanda-practice'
    : 'mock';

  return {
    quotes,
    source,
    fetchedAt: new Date().toISOString(),
  };
}
