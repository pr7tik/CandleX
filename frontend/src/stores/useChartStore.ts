import { create } from 'zustand';
import {
  DARK_CHART_SETTINGS,
  LIGHT_CHART_SETTINGS,
  type ChartSettings,
  type ChartTheme,
  type ChartType,
  type PriceScaleModeSetting,
  type Timeframe,
} from '@candlex/shared';
import { getStoredAuthToken, saveUserSettings } from '../services/apiClient';

const SETTINGS_STORAGE_KEY = 'candlex.chartSettings.v1';
const TIMEZONE_DEFAULT_MIGRATION_KEY = 'candlex.tzDefaultUtcMinus5.v1';

export function loadStoredSettings(): ChartSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DARK_CHART_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ChartSettings>;
    const base = parsed.theme === 'light' ? LIGHT_CHART_SETTINGS : DARK_CHART_SETTINGS;
    const migrated: Partial<ChartSettings> = { ...parsed };
    if (migrated.theme !== 'light') {
      if (migrated.backgroundColor === '#0b0e14') {
        migrated.backgroundColor = DARK_CHART_SETTINGS.backgroundColor;
      }
      if (migrated.gridColor === '#161b26') {
        migrated.gridColor = DARK_CHART_SETTINGS.gridColor;
      }
      if (migrated.textColor === '#94a3b8') {
        migrated.textColor = DARK_CHART_SETTINGS.textColor;
      }
    }
    // One-time migration: switch legacy default 'UTC' to the new default 'UTC-5' (New York)
    if (!localStorage.getItem(TIMEZONE_DEFAULT_MIGRATION_KEY)) {
      localStorage.setItem(TIMEZONE_DEFAULT_MIGRATION_KEY, '1');
      if (!migrated.timezone || migrated.timezone === 'UTC') {
        migrated.timezone = 'UTC-5';
      }
    }
    // Auto Scale always defaults ON whenever the page loads/refreshes
    return {
      ...base,
      ...migrated,
      autoScale: true,
      showPositionProgressLine:
        parsed.showPositionProgressLine ?? base.showPositionProgressLine,
      timezone: migrated.timezone ?? base.timezone,
      scrollSensitivity: parsed.scrollSensitivity ?? base.scrollSensitivity,
    };
  } catch {
    return DARK_CHART_SETTINGS;
  }
}

export function persistSettings(settings: ChartSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

let remoteSettingsSyncTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRemoteSettingsSync(settings: ChartSettings): void {
  if (!getStoredAuthToken() || typeof fetch !== 'function') return;
  if (remoteSettingsSyncTimer !== null) {
    clearTimeout(remoteSettingsSyncTimer);
  }
  remoteSettingsSyncTimer = setTimeout(() => {
    remoteSettingsSyncTimer = null;
    if (!getStoredAuthToken()) return;
    void saveUserSettings(settings).catch(() => {
      // Keep localStorage copy cleanly when offline
    });
  }, 300);
}

export type ActiveLeftTool = 'crosshair' | 'cursor';

interface ChartState {
  instrumentId: string;
  timeframe: Timeframe;
  chartType: ChartType;
  settings: ChartSettings;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  settingsModalOpen: boolean;
  searchModalOpen: boolean;
  activeLeftTool: ActiveLeftTool;
  fitContentNonce: number;
  resetPriceScaleNonce: number;
  zoomInNonce: number;
  zoomOutNonce: number;

  setInstrument: (instrumentId: string) => void;
  setTimeframe: (timeframe: Timeframe) => void;
  setChartType: (chartType: ChartType) => void;
  updateSettings: (partial: Partial<ChartSettings>) => void;
  setTheme: (theme: ChartTheme) => void;
  setPriceScaleMode: (mode: PriceScaleModeSetting) => void;
  toggleAutoScale: () => void;
  resetSettings: () => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  setSettingsModalOpen: (open: boolean) => void;
  setSearchModalOpen: (open: boolean) => void;
  setActiveLeftTool: (tool: ActiveLeftTool) => void;
  triggerFitContent: () => void;
  triggerResetPriceScale: () => void;
  triggerZoomIn: () => void;
  triggerZoomOut: () => void;
  resetChartView: () => void;
}

export const useChartStore = create<ChartState>((set) => ({
  instrumentId: 'XAU_USD',
  timeframe: '1D',
  chartType: 'candlestick',
  settings: loadStoredSettings(),
  leftSidebarOpen: true,
  rightSidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  settingsModalOpen: false,
  searchModalOpen: false,
  activeLeftTool: 'crosshair',
  fitContentNonce: 0,
  resetPriceScaleNonce: 0,
  zoomInNonce: 0,
  zoomOutNonce: 0,

  setInstrument: (instrumentId) => set({ instrumentId }),
  setTimeframe: (timeframe) => set({ timeframe }),
  setChartType: (chartType) => set({ chartType }),

  updateSettings: (partial) =>
    set((state) => {
      const next = { ...state.settings, ...partial };
      persistSettings(next);
      scheduleRemoteSettingsSync(next);
      return { settings: next };
    }),

  setTheme: (theme) =>
    set((state) => {
      const base = theme === 'light' ? LIGHT_CHART_SETTINGS : DARK_CHART_SETTINGS;
      const next: ChartSettings = {
        ...base,
        crosshairMode: state.settings.crosshairMode,
        showGrid: state.settings.showGrid,
        cleanChart: state.settings.cleanChart,
        autoScale: state.settings.autoScale,
        priceScaleMode: state.settings.priceScaleMode,
        showQuickToolsBar: state.settings.showQuickToolsBar,
        showPositionProgressLine: state.settings.showPositionProgressLine,
        timezone: state.settings.timezone,
        scrollSensitivity: state.settings.scrollSensitivity,
      };
      persistSettings(next);
      scheduleRemoteSettingsSync(next);
      return { settings: next };
    }),

  setPriceScaleMode: (priceScaleMode) =>
    set((state) => {
      const next = { ...state.settings, priceScaleMode };
      persistSettings(next);
      scheduleRemoteSettingsSync(next);
      return { settings: next };
    }),

  toggleAutoScale: () =>
    set((state) => {
      const next = { ...state.settings, autoScale: !state.settings.autoScale };
      persistSettings(next);
      scheduleRemoteSettingsSync(next);
      return {
        settings: next,
        ...(next.autoScale ? { resetPriceScaleNonce: state.resetPriceScaleNonce + 1 } : {}),
      };
    }),

  resetSettings: () =>
    set(() => {
      persistSettings(DARK_CHART_SETTINGS);
      scheduleRemoteSettingsSync(DARK_CHART_SETTINGS);
      return { settings: DARK_CHART_SETTINGS };
    }),

  toggleLeftSidebar: () =>
    set((state) => ({ leftSidebarOpen: !state.leftSidebarOpen })),

  toggleRightSidebar: () =>
    set((state) => ({ rightSidebarOpen: !state.rightSidebarOpen })),

  setSettingsModalOpen: (settingsModalOpen) => set({ settingsModalOpen }),
  setSearchModalOpen: (searchModalOpen) => set({ searchModalOpen }),

  setActiveLeftTool: (activeLeftTool) =>
    set((state) => {
      const crosshairMode = activeLeftTool === 'cursor' ? 'hidden' : 'normal';
      const nextSettings = { ...state.settings, crosshairMode } as ChartSettings;
      persistSettings(nextSettings);
      scheduleRemoteSettingsSync(nextSettings);
      return { activeLeftTool, settings: nextSettings };
    }),

  triggerFitContent: () =>
    set((state) => ({ fitContentNonce: state.fitContentNonce + 1 })),

  triggerZoomIn: () =>
    set((state) => ({ zoomInNonce: state.zoomInNonce + 1 })),

  triggerZoomOut: () =>
    set((state) => ({ zoomOutNonce: state.zoomOutNonce + 1 })),

  triggerResetPriceScale: () =>
    set((state) => {
      const next = { ...state.settings, autoScale: true };
      persistSettings(next);
      scheduleRemoteSettingsSync(next);
      return {
        settings: next,
        resetPriceScaleNonce: state.resetPriceScaleNonce + 1,
      };
    }),

  resetChartView: () =>
    set((state) => {
      const next = { ...state.settings, autoScale: true };
      persistSettings(next);
      scheduleRemoteSettingsSync(next);
      return {
        settings: next,
        fitContentNonce: state.fitContentNonce + 1,
        resetPriceScaleNonce: state.resetPriceScaleNonce + 1,
      };
    }),
}));
