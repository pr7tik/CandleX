import { create } from 'zustand';
import {
  DARK_CHART_SETTINGS,
  LIGHT_CHART_SETTINGS,
  type AuthUser,
  type ChartLayoutSnapshot,
  type ChartLayoutSummary,
  type CreateLayoutPayload,
  type DrawingObject,
} from '@candlex/shared';
import {
  ApiError,
  createRemoteLayout,
  deleteRemoteLayout,
  fetchCurrentUser,
  fetchLayoutById,
  fetchLayouts,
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

function getStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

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
  const baseSettings =
    layout.settings?.theme === 'light' ? LIGHT_CHART_SETTINGS : DARK_CHART_SETTINGS;
  const mergedSettings = {
    ...baseSettings,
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
  homeAuthMode: 'login' | 'register' | null;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  profileModalOpen: boolean;
  authLoading: boolean;
  authError: string | null;

  layouts: ChartLayoutSummary[];
  activeLayoutId: string | null;
  layoutsLoading: boolean;
  layoutError: string | null;
  lastSavedAt: number | null;

  setShowHome: (show: boolean) => void;
  redirectToHomeAuth: (mode?: 'login' | 'register') => void;
  setAuthModalOpen: (open: boolean, mode?: 'login' | 'register') => void;
  setProfileModalOpen: (open: boolean) => void;
  clearErrors: () => void;

  hydrateSession: () => Promise<void>;
  hydrateFromHomeMessage: (token: string, user: AuthUser) => Promise<void>;
  hydrateUserWorkspace: (options?: { preserveCurrentChart?: boolean }) => Promise<void>;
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
  user:
    typeof window !== 'undefined' && getStoredAuthToken() ? getStoredAuthUser() : null,
  sessionChecked: true,
  showHome:
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('terminal') !== '1'
      : true,
  homeAuthMode: null,
  authModalOpen: false,
  authModalMode: 'login',
  profileModalOpen: false,
  authLoading: false,
  authError: null,

  layouts: [],
  activeLayoutId: null,
  layoutsLoading: false,
  layoutError: null,
  lastSavedAt: null,

  setShowHome: (showHome) => set({ showHome, homeAuthMode: null }),
  redirectToHomeAuth: (mode = 'login') =>
    set((state) =>
      state.showHome
        ? { showHome: true, homeAuthMode: mode, authModalOpen: false, authError: null }
        : { authModalOpen: true, authModalMode: mode, authError: null },
    ),
  setAuthModalOpen: (authModalOpen, mode) =>
    set((state) => ({
      authModalOpen,
      authModalMode: mode ?? (authModalOpen ? state.authModalMode : 'login'),
      authError: null,
    })),
  setProfileModalOpen: (profileModalOpen) => set({ profileModalOpen, authError: null }),
  clearErrors: () => set({ authError: null, layoutError: null }),

  hydrateSession: async () => {
    if (!getStoredAuthToken()) {
      set({ user: null, sessionChecked: true, authLoading: false });
      return;
    }
    const cachedUser = getStoredAuthUser();
    set({
      ...(cachedUser ? { user: cachedUser } : {}),
      sessionChecked: true,
      authLoading: true,
      authError: null,
    });
    try {
      const { user } = await fetchCurrentUser();
      setStoredAuthUser(user);
      set({ user, sessionChecked: true, authLoading: false });
      await get().hydrateUserWorkspace();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setStoredAuthToken(null);
        setStoredAuthUser(null);
        set({
          user: null,
          sessionChecked: true,
          layouts: [],
          activeLayoutId: null,
          authLoading: false,
        });
        return;
      }
      set({
        sessionChecked: true,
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
      const { token, user } = await loginAccount(userId.trim(), password);
      setStoredAuthToken(token);
      setStoredAuthUser(user);
      set({
        user,
        sessionChecked: true,
        showHome: false,
        homeAuthMode: null,
        authLoading: false,
        authModalOpen: false,
        authError: null,
      });
      await get().hydrateUserWorkspace({ preserveCurrentChart: true });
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
      const { token, user } = await registerAccount(userId.trim(), password);
      setStoredAuthToken(token);
      setStoredAuthUser(user);
      set({
        user,
        sessionChecked: true,
        showHome: false,
        homeAuthMode: null,
        authLoading: false,
        authModalOpen: false,
        authError: null,
      });
      await get().hydrateUserWorkspace({ preserveCurrentChart: true });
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
      authModalOpen: false,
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

  hydrateUserWorkspace: async (options) => {
    if (options?.preserveCurrentChart) {
      try {
        const { layouts } = await fetchLayouts();
        set((state) => ({
          layouts,
          activeLayoutId:
            state.activeLayoutId && layouts.some((l) => l.id === state.activeLayoutId)
              ? state.activeLayoutId
              : null,
        }));
      } catch {
        // Keep current terminal chart and layout state intact if fetch fails
      }
      return;
    }

    const [settingsRes, watchlistsRes, layoutsRes] = await Promise.allSettled([
      fetchUserSettings(),
      fetchUserWatchlists(),
      fetchLayouts(),
    ]);

    if (settingsRes.status === 'fulfilled' && settingsRes.value.settings) {
      const baseSettings =
        settingsRes.value.settings.theme === 'light' ? LIGHT_CHART_SETTINGS : DARK_CHART_SETTINGS;
      const merged = {
        ...baseSettings,
        ...settingsRes.value.settings,
        autoScale: true,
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
