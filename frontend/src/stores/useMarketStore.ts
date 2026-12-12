import { create } from 'zustand';
import {
  DEFAULT_INSTRUMENTS,
  findInstrumentMeta,
  getTimeframeConfig,
  isMarketClosed,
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
import { useReplayStore } from './useReplayStore';

let candlesAbortController: AbortController | null = null;
let candlesInFlightKey: string | null = null;
let candlesInFlightPromise: Promise<void> | null = null;

let quotesAbortController: AbortController | null = null;
let quotesInFlightKey: string | null = null;
let quotesInFlightPromise: Promise<void> | null = null;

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

export function mergeCandleWindows(primary: readonly Candle[], secondary: readonly Candle[]): Candle[] {
  if (primary.length === 0) return secondary.slice();
  if (secondary.length === 0) return primary.slice();
  const map = new Map<number, Candle>();
  for (const c of primary) {
    map.set(c.time, c);
  }
  for (const c of secondary) {
    map.set(c.time, c);
  }
  return Array.from(map.values()).sort((a, b) => a.time - b.time);
}

function mergeHistoryQuote(
  existing: PriceQuote | null,
  incoming: PriceQuote | null,
  instrumentId: string,
): PriceQuote | null {
  if (!incoming) {
    return existing?.instrument === instrumentId ? existing : null;
  }
  if (
    existing?.instrument === instrumentId &&
    existing.tradeable !== undefined &&
    incoming.tradeable === undefined
  ) {
    return { ...incoming, tradeable: existing.tradeable };
  }
  return incoming;
}

export type CandlesWindowMode = 'live' | 'replay-window';

interface MarketState {
  instruments: Instrument[];
  instrumentsSource: MarketDataSource;
  instrumentsLoading: boolean;
  instrumentsError: string | null;

  candles: Candle[];
  activeSeriesKey: string | null;
  historyLoadNonce: number;
  candlesWindowMode: CandlesWindowMode;
  replayFutureLoading: boolean;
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
  loadHistoricalCandles: (
    instrumentId: string,
    timeframe: Timeframe,
    options?: { forceLive?: boolean },
  ) => Promise<void>;
  loadMoreReplayFutureCandles: (instrumentId: string, timeframe: Timeframe) => Promise<void>;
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
  candlesWindowMode: 'live',
  replayFutureLoading: false,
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

  loadHistoricalCandles: async (instrumentId, timeframe, options) => {
    const replay = useReplayStore.getState();
    const anchorCutTime =
      !options?.forceLive && replay.active && replay.cutTime !== null ? replay.cutTime : null;

    const seriesKey = `${instrumentId}:${timeframe}`;
    const flightKey = `${seriesKey}:${anchorCutTime ?? 'live'}`;
    if (candlesInFlightKey === flightKey && candlesInFlightPromise) {
      return candlesInFlightPromise;
    }

    if (candlesAbortController) {
      candlesAbortController.abort();
    }
    const controller = new AbortController();
    candlesAbortController = controller;
    candlesInFlightKey = flightKey;

    const switchingSeries = get().activeSeriesKey !== seriesKey;
    set({
      ...(switchingSeries
        ? {
            candles: [],
            activeSeriesKey: null,
            candlesWindowMode: 'live' as const,
            replayFutureLoading: false,
            latestQuote: null,
            hoveredCandle: null,
            hoveredPrevClose: null,
            candlesCached: false,
          }
        : {}),
      candlesLoading: true,
      candlesError: null,
    });

    const runPromise = (async () => {
      try {
        const tfSec = getTimeframeConfig(timeframe).seconds || 60;
        const nowSec = Math.floor(Date.now() / 1000);

        if (anchorCutTime === null) {
          const res = await fetchHistoricalCandles(instrumentId, timeframe, 500, controller.signal);
          if (controller.signal.aborted) return;

          set((state) => ({
            candles: res.candles,
            activeSeriesKey: seriesKey,
            historyLoadNonce: state.historyLoadNonce + 1,
            candlesWindowMode: 'live',
            replayFutureLoading: false,
            latestQuote: mergeHistoryQuote(state.latestQuote, res.latestQuote, instrumentId),
            dataSource: res.source,
            candlesCached: res.cached,
            candlesLoading: false,
            candlesError: null,
            hoveredCandle: null,
            hoveredPrevClose: null,
          }));
          return;
        }

        // Fast path when cutTime is likely within the latest 500 bars with sufficient prior context
        if (nowSec - anchorCutTime <= 220 * tfSec) {
          const latestRes = await fetchHistoricalCandles(
            instrumentId,
            timeframe,
            500,
            controller.signal,
          );
          if (controller.signal.aborted) return;

          const latestCandles = latestRes.candles;
          let priorCount = 0;
          while (
            priorCount < latestCandles.length &&
            latestCandles[priorCount].time <= anchorCutTime
          ) {
            priorCount += 1;
          }

          if (
            latestCandles.length > 0 &&
            latestCandles[0].time <= anchorCutTime &&
            (priorCount >= 50 || latestCandles.length < 500)
          ) {
            set((state) => ({
              candles: latestCandles,
              activeSeriesKey: seriesKey,
              historyLoadNonce: state.historyLoadNonce + 1,
              candlesWindowMode: 'live',
              replayFutureLoading: false,
              latestQuote: mergeHistoryQuote(state.latestQuote, latestRes.latestQuote, instrumentId),
              dataSource: latestRes.source,
              candlesCached: latestRes.cached,
              candlesLoading: false,
              candlesError: null,
              hoveredCandle: null,
              hoveredPrevClose: null,
            }));
            return;
          }
        }

        // Anchored replay fetch: load ~350 bars before/at cutTime + up to 1000 future bars from cutTime
        const FUTURE_BATCH_COUNT = 1000;
        const [beforeRes, afterRes] = await Promise.all([
          fetchHistoricalCandles(instrumentId, timeframe, 350, controller.signal, {
            to: anchorCutTime + tfSec,
          }),
          fetchHistoricalCandles(instrumentId, timeframe, FUTURE_BATCH_COUNT, controller.signal, {
            from: anchorCutTime,
          }),
        ]);
        if (controller.signal.aborted) return;

        let merged = mergeCandleWindows(beforeRes.candles, afterRes.candles);
        let windowMode: CandlesWindowMode =
          afterRes.candles.length < FUTURE_BATCH_COUNT ? 'live' : 'replay-window';
        let finalQuote = afterRes.latestQuote ?? beforeRes.latestQuote;
        let finalSource = afterRes.source ?? beforeRes.source;
        let finalCached = beforeRes.cached && afterRes.cached;

        if (merged.length === 0) {
          const fallbackRes = await fetchHistoricalCandles(
            instrumentId,
            timeframe,
            500,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          merged = fallbackRes.candles;
          windowMode = 'live';
          finalQuote = fallbackRes.latestQuote;
          finalSource = fallbackRes.source;
          finalCached = fallbackRes.cached;
        }

        set((state) => ({
          candles: merged,
          activeSeriesKey: seriesKey,
          historyLoadNonce: state.historyLoadNonce + 1,
          candlesWindowMode: windowMode,
          replayFutureLoading: false,
          latestQuote: mergeHistoryQuote(state.latestQuote, finalQuote, instrumentId),
          dataSource: finalSource,
          candlesCached: finalCached,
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
      } finally {
        if (candlesInFlightKey === flightKey && candlesAbortController === controller) {
          candlesInFlightKey = null;
          candlesInFlightPromise = null;
        }
      }
    })();

    candlesInFlightPromise = runPromise;
    return runPromise;
  },

  loadMoreReplayFutureCandles: async (instrumentId, timeframe) => {
    const state = get();
    const expectedKey = `${instrumentId}:${timeframe}`;
    if (
      state.activeSeriesKey !== expectedKey ||
      state.candlesWindowMode !== 'replay-window' ||
      state.replayFutureLoading ||
      state.candlesLoading ||
      state.candles.length === 0
    ) {
      return;
    }

    const lastBarTime = state.candles[state.candles.length - 1].time;
    const FUTURE_BATCH_COUNT = 1000;
    set({ replayFutureLoading: true });
    try {
      const res = await fetchHistoricalCandles(instrumentId, timeframe, FUTURE_BATCH_COUNT, undefined, {
        from: lastBarTime + 1,
      });
      set((latest) => {
        if (
          latest.activeSeriesKey !== expectedKey ||
          latest.candlesWindowMode !== 'replay-window'
        ) {
          return { replayFutureLoading: false };
        }
        const merged = mergeCandleWindows(latest.candles, res.candles);
        const reachedLiveEdge = res.candles.length < FUTURE_BATCH_COUNT;
        return {
          candles: merged,
          candlesWindowMode: reachedLiveEdge ? 'live' : 'replay-window',
          replayFutureLoading: false,
          ...(res.latestQuote ? { latestQuote: res.latestQuote } : {}),
        };
      });
    } catch {
      set({ replayFutureLoading: false });
    }
  },

  loadWatchlistQuotes: async (instrumentIds) => {
    if (instrumentIds.length === 0) {
      set({ watchlistQuotes: {}, watchlistQuotesLoading: false });
      return;
    }

    const quotesKey = instrumentIds.join(',');
    if (quotesInFlightKey === quotesKey && quotesInFlightPromise) {
      return quotesInFlightPromise;
    }

    if (quotesAbortController) {
      quotesAbortController.abort();
    }
    const controller = new AbortController();
    quotesAbortController = controller;
    quotesInFlightKey = quotesKey;

    set({ watchlistQuotesLoading: true });
    const runPromise = (async () => {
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
      } finally {
        if (quotesInFlightKey === quotesKey && quotesAbortController === controller) {
          quotesInFlightKey = null;
          quotesInFlightPromise = null;
        }
      }
    })();

    quotesInFlightPromise = runPromise;
    return runPromise;
  },

  applyLiveTick: (activeInstrumentId, quote) => {
    set((state) => {
      const existing = state.watchlistQuotes[quote.instrument];
      const activePrevClose =
        quote.instrument === activeInstrumentId &&
        state.activeSeriesKey?.startsWith(`${activeInstrumentId}:`) &&
        state.candles.length > 1
          ? state.candles[state.candles.length - 2].close
          : null;

      const resolvedTradeable =
        quote.tradeable !== undefined
          ? quote.tradeable
          : existing?.tradeable !== undefined
            ? existing.tradeable
            : state.latestQuote?.instrument === quote.instrument
              ? state.latestQuote.tradeable
              : undefined;
      const mergedQuote: PriceQuote =
        resolvedTradeable !== undefined && quote.tradeable === undefined
          ? { ...quote, tradeable: resolvedTradeable }
          : quote;

      // Never synthesize a bogus prevClose = quote.mid for non-watchlist symbols
      const resolvedPrevClose = existing?.prevClose ?? activePrevClose;
      const nextWatchlistQuotes =
        resolvedPrevClose !== null
          ? (() => {
              const change = mergedQuote.mid - resolvedPrevClose;
              const changePercent = resolvedPrevClose !== 0 ? (change / resolvedPrevClose) * 100 : 0;
              const flashDirection: 'up' | 'down' | null =
                existing && mergedQuote.mid > existing.price
                  ? 'up'
                  : existing && mergedQuote.mid < existing.price
                    ? 'down'
                    : existing?.flashDirection ?? null;
              return {
                ...state.watchlistQuotes,
                [mergedQuote.instrument]: {
                  instrument: mergedQuote.instrument,
                  price: mergedQuote.mid,
                  prevClose: resolvedPrevClose,
                  change,
                  changePercent,
                  bid: mergedQuote.bid,
                  ask: mergedQuote.ask,
                  spread: mergedQuote.spread,
                  time: mergedQuote.time,
                  ...(resolvedTradeable !== undefined ? { tradeable: resolvedTradeable } : {}),
                  flashDirection,
                },
              };
            })()
          : state.watchlistQuotes;

      return {
        ...(mergedQuote.instrument === activeInstrumentId ? { latestQuote: mergedQuote } : {}),
        watchlistQuotes: nextWatchlistQuotes,
      };
    });
  },

  applyLiveCandle: (activeInstrumentId, activeTimeframe, candle) => {
    set((state) => {
      if (
        state.activeSeriesKey !== `${activeInstrumentId}:${activeTimeframe}` ||
        state.candlesWindowMode === 'replay-window'
      ) {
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
      if (
        state.activeSeriesKey !== `${activeInstrumentId}:${activeTimeframe}` ||
        state.candlesWindowMode === 'replay-window'
      ) {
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

export function selectInstrumentMarketClosed(
  state: Pick<
    MarketState,
    'instruments' | 'dataSource' | 'latestQuote' | 'watchlistQuotes' | 'candles'
  >,
  instrumentId: string,
  timeframe: Timeframe,
  lastCandleOverride?: Pick<Candle, 'time' | 'complete'> | null,
): boolean {
  const meta =
    state.instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
  const activeQuote =
    state.latestQuote?.instrument === instrumentId ? state.latestQuote : null;
  const watchlistQuote = state.watchlistQuotes[instrumentId] ?? null;
  const lastCandle =
    lastCandleOverride !== undefined
      ? lastCandleOverride
      : state.candles.length > 0
        ? state.candles[state.candles.length - 1]
        : null;

  return isMarketClosed({
    dataSource: state.dataSource,
    category: meta?.category,
    tradeable: activeQuote?.tradeable ?? watchlistQuote?.tradeable,
    quoteTime: activeQuote?.time ?? watchlistQuote?.time,
    lastCandle,
    timeframe,
  });
}
