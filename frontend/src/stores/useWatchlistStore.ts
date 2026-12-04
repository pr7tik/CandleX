import { create } from 'zustand';
import type { ListType } from '@candlex/shared';
import { getStoredAuthToken, saveUserWatchlist } from '../services/apiClient';

const WATCHLIST_STORAGE_KEY = 'candlex.lists.v2';
const LEGACY_STORAGE_KEY = 'candlex.lists.v1';

interface StoredLists {
  watchlistIds: string[];
  redlistIds: string[];
  symbolsOnly?: boolean;
}

const UNSUPPORTED_INSTRUMENTS = new Set([
  'BTC_USD',
  'ETH_USD',
  'BCH_USD',
  'LTC_USD',
  'MBTC_USD',
  'USD_INR',
]);

function filterSupportedList(ids: string[], fallback: string[]): string[] {
  const cleaned = ids.filter((id) => !UNSUPPORTED_INSTRUMENTS.has(id));
  return cleaned.length > 0 ? cleaned : fallback;
}

const DEFAULT_LISTS: Required<StoredLists> = {
  watchlistIds: ['EUR_USD', 'GBP_USD', 'USD_JPY', 'XAU_USD', 'US30_USD', 'NAS100_USD', 'SPX500_USD'],
  redlistIds: ['XAG_USD', 'DE30_EUR', 'GBP_JPY'],
  symbolsOnly: true,
};

function loadLists(): Required<StoredLists> {
  try {
    const rawV2 = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<StoredLists>;
      return {
        watchlistIds: Array.isArray(parsed.watchlistIds)
          ? filterSupportedList(parsed.watchlistIds, DEFAULT_LISTS.watchlistIds)
          : DEFAULT_LISTS.watchlistIds,
        redlistIds: Array.isArray(parsed.redlistIds)
          ? filterSupportedList(parsed.redlistIds, DEFAULT_LISTS.redlistIds)
          : DEFAULT_LISTS.redlistIds,
        symbolsOnly: typeof parsed.symbolsOnly === 'boolean' ? parsed.symbolsOnly : true,
      };
    }

    // Preserve any user symbols from v1 while enabling default symbolsOnly compact view
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<StoredLists>;
      const migrated: Required<StoredLists> = {
        watchlistIds: Array.isArray(legacy.watchlistIds)
          ? filterSupportedList(legacy.watchlistIds, DEFAULT_LISTS.watchlistIds)
          : DEFAULT_LISTS.watchlistIds,
        redlistIds: Array.isArray(legacy.redlistIds)
          ? filterSupportedList(legacy.redlistIds, DEFAULT_LISTS.redlistIds)
          : DEFAULT_LISTS.redlistIds,
        symbolsOnly: true,
      };
      saveLists(migrated);
      return migrated;
    }

    return DEFAULT_LISTS;
  } catch {
    return DEFAULT_LISTS;
  }
}

export function saveLists(lists: StoredLists): void {
  try {
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(lists));
  } catch {
    // Ignore storage errors
  }
}

const remoteWatchlistTimers: Partial<Record<ListType, ReturnType<typeof setTimeout>>> = {};

function scheduleRemoteWatchlistSync(listType: ListType, instruments: string[]): void {
  if (!getStoredAuthToken() || typeof fetch !== 'function') return;
  const existing = remoteWatchlistTimers[listType];
  if (existing !== undefined) {
    clearTimeout(existing);
  }
  remoteWatchlistTimers[listType] = setTimeout(() => {
    delete remoteWatchlistTimers[listType];
    if (!getStoredAuthToken()) return;
    void saveUserWatchlist(listType, instruments).catch(() => {
      // Keep localStorage copy cleanly when offline
    });
  }, 250);
}

interface WatchlistState {
  activeList: ListType;
  watchlistIds: string[];
  redlistIds: string[];
  filterQuery: string;
  symbolsOnly: boolean;

  setActiveList: (listType: ListType) => void;
  setFilterQuery: (query: string) => void;
  toggleSymbolsOnly: () => void;
  addInstrument: (instrumentId: string, listType: ListType) => void;
  removeInstrument: (instrumentId: string, listType: ListType) => void;
  moveInstrument: (instrumentId: string, listType: ListType, direction: 'up' | 'down') => void;
  reorderInstrument: (fromIndex: number, toIndex: number, listType: ListType) => void;
}

const initialLists = loadLists();

export const useWatchlistStore = create<WatchlistState>((set) => ({
  activeList: 'watchlist',
  watchlistIds: initialLists.watchlistIds,
  redlistIds: initialLists.redlistIds,
  filterQuery: '',
  symbolsOnly: initialLists.symbolsOnly,

  setActiveList: (activeList) => set({ activeList }),
  setFilterQuery: (filterQuery) => set({ filterQuery }),

  toggleSymbolsOnly: () =>
    set((state) => {
      const nextSymbolsOnly = !state.symbolsOnly;
      saveLists({
        watchlistIds: state.watchlistIds,
        redlistIds: state.redlistIds,
        symbolsOnly: nextSymbolsOnly,
      });
      return { symbolsOnly: nextSymbolsOnly };
    }),

  addInstrument: (instrumentId, listType) =>
    set((state) => {
      const key = listType === 'watchlist' ? 'watchlistIds' : 'redlistIds';
      if (state[key].includes(instrumentId)) return state;
      const updated = {
        watchlistIds:
          listType === 'watchlist' ? [...state.watchlistIds, instrumentId] : state.watchlistIds,
        redlistIds: listType === 'redlist' ? [...state.redlistIds, instrumentId] : state.redlistIds,
        symbolsOnly: state.symbolsOnly,
      };
      saveLists(updated);
      scheduleRemoteWatchlistSync(listType, listType === 'watchlist' ? updated.watchlistIds : updated.redlistIds);
      return updated;
    }),

  removeInstrument: (instrumentId, listType) =>
    set((state) => {
      const updated = {
        watchlistIds:
          listType === 'watchlist'
            ? state.watchlistIds.filter((id) => id !== instrumentId)
            : state.watchlistIds,
        redlistIds:
          listType === 'redlist'
            ? state.redlistIds.filter((id) => id !== instrumentId)
            : state.redlistIds,
        symbolsOnly: state.symbolsOnly,
      };
      saveLists(updated);
      scheduleRemoteWatchlistSync(listType, listType === 'watchlist' ? updated.watchlistIds : updated.redlistIds);
      return updated;
    }),

  moveInstrument: (instrumentId, listType, direction) =>
    set((state) => {
      const list = [...(listType === 'watchlist' ? state.watchlistIds : state.redlistIds)];
      const idx = list.indexOf(instrumentId);
      if (idx === -1) return state;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= list.length) return state;
      [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
      const updated = {
        watchlistIds: listType === 'watchlist' ? list : state.watchlistIds,
        redlistIds: listType === 'redlist' ? list : state.redlistIds,
        symbolsOnly: state.symbolsOnly,
      };
      saveLists(updated);
      scheduleRemoteWatchlistSync(listType, list);
      return updated;
    }),

  reorderInstrument: (fromIndex, toIndex, listType) =>
    set((state) => {
      const list = [...(listType === 'watchlist' ? state.watchlistIds : state.redlistIds)];
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= list.length ||
        toIndex >= list.length ||
        fromIndex === toIndex
      ) {
        return state;
      }
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      const updated = {
        watchlistIds: listType === 'watchlist' ? list : state.watchlistIds,
        redlistIds: listType === 'redlist' ? list : state.redlistIds,
        symbolsOnly: state.symbolsOnly,
      };
      saveLists(updated);
      scheduleRemoteWatchlistSync(listType, list);
      return updated;
    }),
}));
