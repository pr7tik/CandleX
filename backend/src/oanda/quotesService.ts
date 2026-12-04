import {
  normalizeInstrumentId,
  type MarketDataSource,
  type PriceQuote,
  type QuotesResponse,
  type WatchlistQuote,
} from '@candlex/shared';
import { env } from '../config/env.js';
import { getHistoricalCandles } from './historicalService.js';
import { getAvailableInstruments } from './instrumentService.js';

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

  const results = await Promise.allSettled(
    validInstruments.map(async (instrument): Promise<WatchlistQuote | null> => {
      const history = await getHistoricalCandles({
        instrument,
        timeframe: '1D',
        count: 2,
      });

      if (history.candles.length === 0) return null;

      const latestBar = history.candles[history.candles.length - 1];
      const prevBar = history.candles.length >= 2 ? history.candles[history.candles.length - 2] : null;
      const prevClose = prevBar ? prevBar.close : latestBar.open;

      const live = getLiveQuote?.(instrument);
      const price = live ? live.mid : latestBar.close;
      const change = price - prevClose;
      const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

      return {
        instrument,
        price,
        prevClose,
        change,
        changePercent,
        bid: live?.bid ?? history.latestQuote?.bid,
        ask: live?.ask ?? history.latestQuote?.ask,
        spread: live?.spread ?? history.latestQuote?.spread,
        time: live?.time ?? history.latestQuote?.time ?? new Date(latestBar.time * 1000).toISOString(),
      };
    }),
  );

  const quotes: WatchlistQuote[] = [];
  for (const res of results) {
    if (res.status === 'fulfilled' && res.value !== null) {
      quotes.push(res.value);
    }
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
