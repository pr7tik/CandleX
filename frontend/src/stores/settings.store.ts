import { create } from 'zustand';
import type { ChartSettings, ChartTheme } from '@charting/shared';

const STORAGE_KEY = 'chartflow_settings_v1';

export const DARK_SETTINGS_PRESET: ChartSettings = {
  theme: 'dark',
  bullColor: '#26a69a',
  bearColor: '#ef5350',
  bgColor: '#131722',
  gridColor: '#1e222d',
  textColor: '#d1d4dc',
  crosshairColor: '#758696',
  crosshairStyle: 'dashed',
};

export const LIGHT_SETTINGS_PRESET: ChartSettings = {
  theme: 'light',
  bullColor: '#089981',
  bearColor: '#f23645',
  bgColor: '#ffffff',
  gridColor: '#f0f3fa',
  textColor: '#131722',
  crosshairColor: '#9598a1',
  crosshairStyle: 'dashed',
};

function loadInitialSettings(): ChartSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DARK_SETTINGS_PRESET;
    return { ...DARK_SETTINGS_PRESET, ...(JSON.parse(raw) as Partial<ChartSettings>) };
  } catch {
    return DARK_SETTINGS_PRESET;
  }
}

function saveSettings(settings: ChartSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

interface SettingsStoreState {
  settings: ChartSettings;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  updateSettings: (patch: Partial<ChartSettings>) => void;
  applyThemePreset: (theme: ChartTheme) => void;
  resetDefaults: () => void;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  settings: loadInitialSettings(),
  modalOpen: false,

  setModalOpen: (modalOpen) => set({ modalOpen }),

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    saveSettings(next);
    set({ settings: next });
  },

  applyThemePreset: (theme) => {
    const next =
      theme === 'light' ? { ...LIGHT_SETTINGS_PRESET } : { ...DARK_SETTINGS_PRESET };
    saveSettings(next);
    set({ settings: next });
  },

  resetDefaults: () => {
    const next = { ...DARK_SETTINGS_PRESET };
    saveSettings(next);
    set({ settings: next });
  },
}));