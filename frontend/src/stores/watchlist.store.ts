import { create } from 'zustand';
import { CORE_INSTRUMENTS } from '@charting/shared';
import { fetchHistoricalCandles } from '../services/api.client';

const STORAGE_KEY = 'chartflow_watchlist_v1';

const DEFAULT_WATCHLIST: string[] = CORE_INSTRUMENTS.map((i) => i.id);

export interface WatchlistQuote {
  instrumentId: string;
  lastPrice: number;
  prevClose: number;
  change: number;
  changePercent: number;
}

function loadInitialSymbols(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WATCHLIST;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
      return parsed.length > 0 ? parsed : DEFAULT_WATCHLIST;
    }
    return DEFAULT_WATCHLIST;
  } catch {
    return DEFAULT_WATCHLIST;
  }
}

function persistSymbols(symbols: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
  } catch {
    // ignore storage errors
  }
}

interface WatchlistStoreState {
  symbols: string[];
  quotes: Record<string, WatchlistQuote>;

  addSymbol: (instrumentId: string) => void;
  removeSymbol: (instrumentId: string) => void;
  reorderSymbols: (fromIndex: number, toIndex: number) => void;
  hydrateQuoteBaseline: (instrumentId: string) => Promise<void>;
  hydrateAllBaselines: () => Promise<void>;
  applyLiveTick: (instrumentId: string, mid: number) => void;
}

export const useWatchlistStore = create<WatchlistStoreState>((set, get) => ({
  symbols: loadInitialSymbols(),
  quotes: {},

  addSymbol: (instrumentId) => {
    const current = get().symbols;
    if (current.includes(instrumentId)) return;
    const next = [...current, instrumentId];
    persistSymbols(next);
    set({ symbols: next });
    void get().hydrateQuoteBaseline(instrumentId);
  },

  removeSymbol: (instrumentId) => {
    const next = get().symbols.filter((s) => s !== instrumentId);
    persistSymbols(next);
    set({ symbols: next });
  },

  reorderSymbols: (fromIndex, toIndex) => {
    const list = [...get().symbols];
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= list.length ||
      toIndex >= list.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    persistSymbols(list);
    set({ symbols: list });
  },

  hydrateQuoteBaseline: async (instrumentId) => {
    try {
      const res = await fetchHistoricalCandles(instrumentId, '1D', 10);
      if (res.candles.length === 0) return;

      const last = res.candles[res.candles.length - 1];
      const prev =
        res.candles.length >= 2 ? res.candles[res.candles.length - 2] : last;
      const change = last.close - prev.close;
      const changePercent = prev.close !== 0 ? (change / prev.close) * 100 : 0;

      set((state) => ({
        quotes: {
          ...state.quotes,
          [instrumentId]: {
            instrumentId,
            lastPrice: last.close,
            prevClose: prev.close,
            change,
            changePercent,
          },
        },
      }));
    } catch {
      // Ignore individual baseline fetch failures
    }
  },

  hydrateAllBaselines: async () => {
    const symbols = get().symbols;
    await Promise.allSettled(symbols.map((id) => get().hydrateQuoteBaseline(id)));
  },

  applyLiveTick: (instrumentId, mid) => {
    set((state) => {
      const existing = state.quotes[instrumentId];
      const prevClose = existing?.prevClose ?? mid;
      const change = mid - prevClose;
      const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

      return {
        quotes: {
          ...state.quotes,
          [instrumentId]: {
            instrumentId,
            lastPrice: mid,
            prevClose,
            change,
            changePercent,
          },
        },
      };
    });
  },
}));