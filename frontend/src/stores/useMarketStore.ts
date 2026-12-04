import { create } from 'zustand';
import {
  DEFAULT_INSTRUMENTS,
  type Candle,
  type HealthResponse,
  type Instrument,
  type MarketDataSource,
  type OandaStreamStatus,
  type PriceQuote,
  type Timeframe,
  type WatchlistQuote,
} from '@candlex/shared';
import {
  fetchBackendHealth,
  fetchBatchQuotes,
  fetchHistoricalCandles,
  fetchInstruments,
} from '../services/apiClient';
import type { WsConnectionState } from '../services/wsClient';

let candlesAbortController: AbortController | null = null;
let quotesAbortController: AbortController | null = null;

export interface LiveWatchlistQuote extends WatchlistQuote {
  flashDirection?: 'up' | 'down' | null;
}

export function mergeCandleIntoSeries(candles: Candle[], incoming: Candle): Candle[] {
  if (candles.length === 0) return [incoming];
  const last = candles[candles.length - 1];
  if (incoming.time === last.time) {
    const next = candles.slice();
    next[next.length - 1] = incoming;
    return next;
  }
  if (incoming.time > last.time) {
    return [...candles, incoming];
  }
  const idx = candles.findIndex((c) => c.time === incoming.time);
  if (idx !== -1) {
    const next = candles.slice();
    next[idx] = incoming;
    return next;
  }
  return candles;
}

export function reconcileCandlesInSeries(candles: Candle[], reconciled: Candle[]): Candle[] {
  if (reconciled.length === 0) return candles;
  const map = new Map<number, Candle>();
  for (const c of candles) {
    map.set(c.time, c);
  }
  for (const r of reconciled) {
    const existing = map.get(r.time);
    if (existing && !r.complete && existing.time === r.time && !existing.complete) {
      map.set(r.time, {
        time: r.time,
        open: r.open,
        high: Math.max(r.high, existing.high),
        low: Math.min(r.low, existing.low),
        close: existing.close,
        volume: Math.max(r.volume, existing.volume),
        complete: false,
      });
    } else {
      map.set(r.time, r);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.time - b.time);
}

interface MarketState {
  instruments: Instrument[];
  instrumentsSource: MarketDataSource;
  instrumentsLoading: boolean;
  instrumentsError: string | null;

  candles: Candle[];
  activeSeriesKey: string | null;
  historyLoadNonce: number;
  latestQuote: PriceQuote | null;
  dataSource: MarketDataSource;
  candlesLoading: boolean;
  candlesError: string | null;
  candlesCached: boolean;

  watchlistQuotes: Record<string, LiveWatchlistQuote>;
  watchlistQuotesSource: MarketDataSource;
  watchlistQuotesLoading: boolean;

  wsState: WsConnectionState;
  oandaStreamStatus: OandaStreamStatus;
  oandaStreamMessage: string | null;

  hoveredCandle: Candle | null;
  hoveredPrevClose: number | null;
  backendHealth: HealthResponse | null;
  backendChecked: boolean;

  loadInstruments: (forceRefresh?: boolean) => Promise<void>;
  loadHistoricalCandles: (instrumentId: string, timeframe: Timeframe) => Promise<void>;
  loadWatchlistQuotes: (instrumentIds: string[]) => Promise<void>;
  applyLiveTick: (activeInstrumentId: string, quote: PriceQuote) => void;
  applyLiveCandle: (
    activeInstrumentId: string,
    activeTimeframe: Timeframe,
    candle: Candle,
  ) => void;
  applyReconciledCandles: (
    activeInstrumentId: string,
    activeTimeframe: Timeframe,
    reconciled: Candle[],
  ) => void;
  setWsState: (wsState: WsConnectionState) => void;
  setOandaStreamStatus: (status: OandaStreamStatus, message?: string | null) => void;
  setHoveredTime: (timeSec: number | null) => void;
  checkBackendHealth: () => Promise<void>;
}

export const useMarketStore = create<MarketState>((set, get) => ({
  instruments: [...DEFAULT_INSTRUMENTS],
  instrumentsSource: 'mock',
  instrumentsLoading: false,
  instrumentsError: null,

  candles: [],
  activeSeriesKey: null,
  historyLoadNonce: 0,
  latestQuote: null,
  dataSource: 'mock',
  candlesLoading: false,
  candlesError: null,
  candlesCached: false,

  watchlistQuotes: {},
  watchlistQuotesSource: 'mock',
  watchlistQuotesLoading: false,

  wsState: 'disconnected',
  oandaStreamStatus: 'unconfigured',
  oandaStreamMessage: null,

  hoveredCandle: null,
  hoveredPrevClose: null,
  backendHealth: null,
  backendChecked: false,

  loadInstruments: async (forceRefresh = false) => {
    set({ instrumentsLoading: true, instrumentsError: null });
    try {
      const res = await fetchInstruments(forceRefresh);
      set({
        instruments: res.instruments,
        instrumentsSource: res.source,
        instrumentsLoading: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load instruments';
      set({
        instrumentsLoading: false,
        instrumentsError: message,
      });
    }
  },

  loadHistoricalCandles: async (instrumentId, timeframe) => {
    if (candlesAbortController) {
      candlesAbortController.abort();
    }
    const controller = new AbortController();
    candlesAbortController = controller;

    set({
      candlesLoading: true,
      candlesError: null,
    });

    try {
      const res = await fetchHistoricalCandles(instrumentId, timeframe, 500, controller.signal);
      if (controller.signal.aborted) return;

      set((state) => ({
        candles: res.candles,
        activeSeriesKey: `${instrumentId}:${timeframe}`,
        historyLoadNonce: state.historyLoadNonce + 1,
        latestQuote: res.latestQuote,
        dataSource: res.source,
        candlesCached: res.cached,
        candlesLoading: false,
        candlesError: null,
        hoveredCandle: null,
        hoveredPrevClose: null,
      }));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (controller.signal.aborted) return;

      const message = err instanceof Error ? err.message : 'Failed to load historical candles';
      set({
        candlesLoading: false,
        candlesError: message,
      });
    }
  },

  loadWatchlistQuotes: async (instrumentIds) => {
    if (instrumentIds.length === 0) {
      set({ watchlistQuotes: {}, watchlistQuotesLoading: false });
      return;
    }

    if (quotesAbortController) {
      quotesAbortController.abort();
    }
    const controller = new AbortController();
    quotesAbortController = controller;

    set({ watchlistQuotesLoading: true });
    try {
      const res = await fetchBatchQuotes(instrumentIds, controller.signal);
      if (controller.signal.aborted) return;

      set((state) => {
        const nextMap: Record<string, LiveWatchlistQuote> = {};
        for (const q of res.quotes) {
          const existing = state.watchlistQuotes[q.instrument];
          nextMap[q.instrument] = {
            ...q,
            flashDirection: existing?.flashDirection ?? null,
          };
        }
        return {
          watchlistQuotes: nextMap,
          watchlistQuotesSource: res.source,
          watchlistQuotesLoading: false,
        };
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      set({ watchlistQuotesLoading: false });
    }
  },

  applyLiveTick: (activeInstrumentId, quote) => {
    set((state) => {
      const existing = state.watchlistQuotes[quote.instrument];
      const prevClose = existing?.prevClose ?? quote.mid;
      const change = quote.mid - prevClose;
      const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;
      const flashDirection: 'up' | 'down' | null =
        existing && quote.mid > existing.price
          ? 'up'
          : existing && quote.mid < existing.price
            ? 'down'
            : existing?.flashDirection ?? null;

      return {
        ...(quote.instrument === activeInstrumentId ? { latestQuote: quote } : {}),
        watchlistQuotes: {
          ...state.watchlistQuotes,
          [quote.instrument]: {
            instrument: quote.instrument,
            price: quote.mid,
            prevClose,
            change,
            changePercent,
            bid: quote.bid,
            ask: quote.ask,
            spread: quote.spread,
            time: quote.time,
            flashDirection,
          },
        },
      };
    });
  },

  applyLiveCandle: (activeInstrumentId, activeTimeframe, candle) => {
    set((state) => {
      if (state.activeSeriesKey !== `${activeInstrumentId}:${activeTimeframe}`) {
        return state;
      }
      const nextCandles = mergeCandleIntoSeries(state.candles, candle);
      const shouldUpdateHover = state.hoveredCandle?.time === candle.time;
      return {
        candles: nextCandles,
        ...(shouldUpdateHover ? { hoveredCandle: candle } : {}),
      };
    });
  },

  applyReconciledCandles: (activeInstrumentId, activeTimeframe, reconciled) => {
    set((state) => {
      if (state.activeSeriesKey !== `${activeInstrumentId}:${activeTimeframe}`) {
        return state;
      }
      const nextCandles = reconcileCandlesInSeries(state.candles, reconciled);
      const hoveredMatch = state.hoveredCandle
        ? nextCandles.find((c) => c.time === state.hoveredCandle?.time) ?? state.hoveredCandle
        : null;
      return {
        candles: nextCandles,
        ...(state.hoveredCandle ? { hoveredCandle: hoveredMatch } : {}),
      };
    });
  },

  setWsState: (wsState) => set({ wsState }),

  setOandaStreamStatus: (oandaStreamStatus, message = null) =>
    set({ oandaStreamStatus, oandaStreamMessage: message }),

  setHoveredTime: (timeSec) => {
    if (timeSec === null) {
      set({ hoveredCandle: null, hoveredPrevClose: null });
      return;
    }
    const { candles } = get();
    const index = candles.findIndex((c) => c.time === timeSec);
    if (index === -1) {
      set({ hoveredCandle: null, hoveredPrevClose: null });
      return;
    }
    const candle = candles[index];
    const prevClose = index > 0 ? candles[index - 1].close : candle.open;
    set({ hoveredCandle: candle, hoveredPrevClose: prevClose });
  },

  checkBackendHealth: async () => {
    const health = await fetchBackendHealth();
    set({ backendHealth: health, backendChecked: true });
  },
}));
