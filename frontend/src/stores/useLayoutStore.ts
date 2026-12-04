import { create } from 'zustand';
import {
  DARK_CHART_SETTINGS,
  type AuthUser,
  type ChartLayoutSnapshot,
  type ChartLayoutSummary,
  type CreateLayoutPayload,
  type DrawingObject,
} from '@candlex/shared';
import {
  createRemoteLayout,
  deleteRemoteLayout,
  fetchCurrentUser,
  fetchLayoutById,
  fetchLayouts,
  fetchSavedIndicators,
  fetchUserSettings,
  fetchUserWatchlists,
  getStoredAuthToken,
  loginAccount,
  registerAccount,
  renameRemoteLayout,
  saveRemoteLayout,
  setStoredAuthToken,
  updateUserAvatar,
} from '../services/apiClient';
import { persistSettings, useChartStore } from './useChartStore';
import { getDrawingChartKey, useDrawingStore } from './useDrawingStore';
import { useIndicatorStore } from './useIndicatorStore';
import { saveLists, useWatchlistStore } from './useWatchlistStore';

const AUTH_USER_KEY = 'candlex.authUser.v1';
const SERVER_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function setStoredAuthUser(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

function collectCurrentSnapshot(): Omit<CreateLayoutPayload, 'name'> {
  const chart = useChartStore.getState();
  const wl = useWatchlistStore.getState();
  const ind = useIndicatorStore.getState();
  const draw = useDrawingStore.getState();

  const allDrawings: DrawingObject[] = Object.values(draw.drawingsByChartKey).flat();

  return {
    instrument: chart.instrumentId,
    timeframe: chart.timeframe,
    chartType: chart.chartType,
    settings: chart.settings,
    watchlist: {
      watchlistIds: wl.watchlistIds,
      redlistIds: wl.redlistIds,
    },
    indicators: ind.activeIndicators,
    drawings: allDrawings,
  };
}

function applyLayoutSnapshot(layout: ChartLayoutSnapshot): void {
  const mergedSettings = {
    ...DARK_CHART_SETTINGS,
    ...(layout.settings ?? {}),
  };
  persistSettings(mergedSettings);
  useChartStore.setState({
    instrumentId: layout.instrument,
    timeframe: layout.timeframe,
    chartType: layout.chartType,
    settings: mergedSettings,
  });

  const currentWl = useWatchlistStore.getState();
  const nextWatchlistIds = Array.isArray(layout.watchlist?.watchlistIds)
    ? layout.watchlist.watchlistIds
    : currentWl.watchlistIds;
  const nextRedlistIds = Array.isArray(layout.watchlist?.redlistIds)
    ? layout.watchlist.redlistIds
    : currentWl.redlistIds;
  saveLists({
    watchlistIds: nextWatchlistIds,
    redlistIds: nextRedlistIds,
    symbolsOnly: currentWl.symbolsOnly,
  });
  useWatchlistStore.setState({
    watchlistIds: nextWatchlistIds,
    redlistIds: nextRedlistIds,
  });

  useIndicatorStore.setState({
    activeIndicators: Array.isArray(layout.indicators) ? layout.indicators : [],
    resultsByInstanceId: {},
  });

  const grouped: Record<string, DrawingObject[]> = {};
  for (const d of layout.drawings ?? []) {
    const key = getDrawingChartKey(d.instrument, d.timeframe);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(d);
  }
  useDrawingStore.getState().replaceAllDrawings(grouped);
}

interface LayoutState {
  user: AuthUser | null;
  sessionChecked: boolean;
  showHome: boolean;
  authModalOpen: boolean;
  profileModalOpen: boolean;
  authLoading: boolean;
  authError: string | null;

  layouts: ChartLayoutSummary[];
  activeLayoutId: string | null;
  layoutsLoading: boolean;
  layoutError: string | null;
  lastSavedAt: number | null;

  setShowHome: (show: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setProfileModalOpen: (open: boolean) => void;
  clearErrors: () => void;

  hydrateSession: () => Promise<void>;
  hydrateFromHomeMessage: (token: string, user: AuthUser) => Promise<void>;
  hydrateUserWorkspace: () => Promise<void>;
  login: (userId: string, password: string) => Promise<boolean>;
  register: (userId: string, password: string) => Promise<boolean>;
  updateAvatar: (avatarUrl: string | null) => Promise<boolean>;
  logout: () => void;

  refreshLayouts: () => Promise<void>;
  createLayout: (name: string) => Promise<ChartLayoutSnapshot | null>;
  saveActiveLayout: () => Promise<ChartLayoutSnapshot | null>;
  loadLayout: (id: string) => Promise<boolean>;
  renameLayout: (id: string, name: string) => Promise<boolean>;
  deleteLayout: (id: string) => Promise<boolean>;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  user: null,
  sessionChecked: false,
  showHome: true,
  authModalOpen: false,
  profileModalOpen: false,
  authLoading: false,
  authError: null,

  layouts: [],
  activeLayoutId: null,
  layoutsLoading: false,
  layoutError: null,
  lastSavedAt: null,

  setShowHome: (showHome) => set({ showHome }),
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen, authError: null }),
  setProfileModalOpen: (profileModalOpen) => set({ profileModalOpen, authError: null }),
  clearErrors: () => set({ authError: null, layoutError: null }),

  hydrateSession: async () => {
    if (!getStoredAuthToken()) {
      set({ user: null, sessionChecked: true, showHome: true });
      return;
    }
    set({ authLoading: true, authError: null });
    try {
      const { user } = await fetchCurrentUser();
      setStoredAuthUser(user);
      set({ user, sessionChecked: true, authLoading: false });
      await get().hydrateUserWorkspace();
    } catch {
      setStoredAuthToken(null);
      setStoredAuthUser(null);
      set({
        user: null,
        sessionChecked: true,
        layouts: [],
        activeLayoutId: null,
        authLoading: false,
      });
    }
  },

  hydrateFromHomeMessage: async (token, user) => {
    setStoredAuthToken(token);
    setStoredAuthUser(user);
    set({ user, sessionChecked: true, showHome: false, authModalOpen: false, authError: null });
    await get().hydrateUserWorkspace();
  },

  login: async (userId, password) => {
    set({ authLoading: true, authError: null });
    try {
      const { token, user } = await loginAccount(userId, password);
      setStoredAuthToken(token);
      setStoredAuthUser(user);
      set({ user, sessionChecked: true, showHome: false, authLoading: false, authModalOpen: false });
      await get().hydrateUserWorkspace();
      return true;
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Sign in failed.',
      });
      return false;
    }
  },

  register: async (userId, password) => {
    set({ authLoading: true, authError: null });
    try {
      const { token, user } = await registerAccount(userId, password);
      setStoredAuthToken(token);
      setStoredAuthUser(user);
      set({ user, sessionChecked: true, showHome: false, authLoading: false, authModalOpen: false });
      await get().hydrateUserWorkspace();
      return true;
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Sign up failed.',
      });
      return false;
    }
  },

  updateAvatar: async (avatarUrl) => {
    set({ authLoading: true, authError: null });
    try {
      const { user } = await updateUserAvatar(avatarUrl);
      setStoredAuthUser(user);
      set({ user, authLoading: false });
      return true;
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Failed to update avatar.',
      });
      return false;
    }
  },

  logout: () => {
    setStoredAuthToken(null);
    setStoredAuthUser(null);
    set({
      user: null,
      showHome: true,
      layouts: [],
      activeLayoutId: null,
      authError: null,
      layoutError: null,
      profileModalOpen: false,
    });
  },

  refreshLayouts: async () => {
    if (!get().user) return;
    set({ layoutsLoading: true, layoutError: null });
    try {
      const { layouts } = await fetchLayouts();
      set({ layouts, layoutsLoading: false });
    } catch (err) {
      set({
        layoutsLoading: false,
        layoutError: err instanceof Error ? err.message : 'Failed to load layouts.',
      });
    }
  },

  createLayout: async (name) => {
    if (!get().user) {
      set({ authModalOpen: true });
      return null;
    }
    set({ layoutsLoading: true, layoutError: null });
    try {
      const snapshot = collectCurrentSnapshot();
      const { layout } = await createRemoteLayout({ name, ...snapshot });
      set((state) => ({
        layouts: [layout, ...state.layouts],
        activeLayoutId: layout.id,
        layoutsLoading: false,
        lastSavedAt: Date.now(),
      }));
      return layout;
    } catch (err) {
      set({
        layoutsLoading: false,
        layoutError: err instanceof Error ? err.message : 'Failed to create layout.',
      });
      return null;
    }
  },

  saveActiveLayout: async () => {
    const activeId = get().activeLayoutId;
    if (!get().user) {
      set({ authModalOpen: true });
      return null;
    }
    if (!activeId) return null;

    set({ layoutsLoading: true, layoutError: null });
    try {
      const snapshot = collectCurrentSnapshot();
      const { layout } = await saveRemoteLayout(activeId, snapshot);
      set((state) => ({
        layouts: state.layouts.map((l) => (l.id === layout.id ? layout : l)),
        layoutsLoading: false,
        lastSavedAt: Date.now(),
      }));
      return layout;
    } catch (err) {
      set({
        layoutsLoading: false,
        layoutError: err instanceof Error ? err.message : 'Failed to save layout.',
      });
      return null;
    }
  },

  loadLayout: async (id) => {
    if (!get().user) return false;
    set({ layoutsLoading: true, layoutError: null });
    try {
      const { layout } = await fetchLayoutById(id);
      applyLayoutSnapshot(layout);
      set({ activeLayoutId: layout.id, layoutsLoading: false });
      return true;
    } catch (err) {
      set({
        layoutsLoading: false,
        layoutError: err instanceof Error ? err.message : 'Failed to load layout.',
      });
      return false;
    }
  },

  renameLayout: async (id, name) => {
    if (!get().user) return false;
    set({ layoutsLoading: true, layoutError: null });
    try {
      const { layout } = await renameRemoteLayout(id, name);
      set((state) => ({
        layouts: state.layouts.map((l) => (l.id === layout.id ? layout : l)),
        layoutsLoading: false,
        lastSavedAt: Date.now(),
      }));
      return true;
    } catch (err) {
      set({
        layoutsLoading: false,
        layoutError: err instanceof Error ? err.message : 'Failed to rename layout.',
      });
      return false;
    }
  },

  deleteLayout: async (id) => {
    if (!get().user) return false;
    set({ layoutsLoading: true, layoutError: null });
    try {
      await deleteRemoteLayout(id);
      set((state) => ({
        layouts: state.layouts.filter((l) => l.id !== id),
        activeLayoutId: state.activeLayoutId === id ? null : state.activeLayoutId,
        layoutsLoading: false,
      }));
      return true;
    } catch (err) {
      set({
        layoutsLoading: false,
        layoutError: err instanceof Error ? err.message : 'Failed to delete layout.',
      });
      return false;
    }
  },

  hydrateUserWorkspace: async () => {
    const [settingsRes, watchlistsRes, indicatorsRes, layoutsRes] = await Promise.allSettled([
      fetchUserSettings(),
      fetchUserWatchlists(),
      fetchSavedIndicators(),
      fetchLayouts(),
    ]);

    if (settingsRes.status === 'fulfilled' && settingsRes.value.settings) {
      const merged = {
        ...DARK_CHART_SETTINGS,
        ...settingsRes.value.settings,
      };
      persistSettings(merged);
      useChartStore.setState({ settings: merged });
    }

    if (watchlistsRes.status === 'fulfilled') {
      const { watchlistIds, redlistIds } = watchlistsRes.value;
      if (watchlistIds.length > 0 || redlistIds.length > 0) {
        const currentWl = useWatchlistStore.getState();
        const nextWatchlistIds = watchlistIds.length > 0 ? watchlistIds : currentWl.watchlistIds;
        const nextRedlistIds = redlistIds.length > 0 ? redlistIds : currentWl.redlistIds;
        saveLists({
          watchlistIds: nextWatchlistIds,
          redlistIds: nextRedlistIds,
          symbolsOnly: currentWl.symbolsOnly,
        });
        useWatchlistStore.setState({
          watchlistIds: nextWatchlistIds,
          redlistIds: nextRedlistIds,
        });
      }
    }

    if (indicatorsRes.status === 'fulfilled' && indicatorsRes.value.indicators.length > 0) {
      const remoteMapped = indicatorsRes.value.indicators.map((ind) => ({
        ...ind,
        isBuiltin: false as const,
      }));
      const localUnsynced = useIndicatorStore
        .getState()
        .customDefinitions.filter((d) => !SERVER_UUID_RE.test(d.id));
      const mergedCustom = [
        ...remoteMapped,
        ...localUnsynced.filter((local) => !remoteMapped.some((r) => r.name === local.name)),
      ];
      useIndicatorStore.setState({ customDefinitions: mergedCustom });
    }

    if (layoutsRes.status === 'fulfilled') {
      set((state) => ({
        layouts: layoutsRes.value.layouts,
        activeLayoutId:
          state.activeLayoutId &&
          layoutsRes.value.layouts.some((l) => l.id === state.activeLayoutId)
            ? state.activeLayoutId
            : null,
      }));
    }
  },
}));
