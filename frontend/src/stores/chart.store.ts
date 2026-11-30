import { create } from 'zustand';
import {
  CORE_INSTRUMENTS,
  type ChartType,
  type DataSourceMode,
  type Instrument,
  type Timeframe,
} from '@charting/shared';
import type { CrosshairModeSetting } from '../config/constants';
import { fetchAvailableInstruments } from '../services/api.client';

interface ChartStoreState {
  instruments: Instrument[];
  instrumentsLoaded: boolean;
  selectedInstrumentId: string;
  timeframe: Timeframe;
  chartType: ChartType;
  dataSourceMode: DataSourceMode | null;
  candleCount: number;
  isLoadingCandles: boolean;
  candlesError: string | null;
  crosshairMode: CrosshairModeSetting;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  /** Strictly empty by default — indicators are ONLY added by user action (Phase 6) */
  activeIndicatorIds: string[];

  loadInstruments: () => Promise<void>;
  setInstrument: (instrumentId: string) => void;
  setTimeframe: (timeframe: Timeframe) => void;
  setChartType: (chartType: ChartType) => void;
  setDataSourceMode: (mode: DataSourceMode | null) => void;
  setCandleCount: (count: number) => void;
  setCandleLoading: (loading: boolean, error?: string | null) => void;
  setCrosshairMode: (mode: CrosshairModeSetting) => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  getSelectedInstrument: () => Instrument;
}

export const useChartStore = create<ChartStoreState>((set, get) => ({
  instruments: [...CORE_INSTRUMENTS],
  instrumentsLoaded: false,
  selectedInstrumentId: 'EUR_USD',
  timeframe: '1h',
  chartType: 'candlestick',
  dataSourceMode: null,
  candleCount: 0,
  isLoadingCandles: false,
  candlesError: null,
  crosshairMode: 'normal',
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  activeIndicatorIds: [],

  loadInstruments: async () => {
    try {
      const res = await fetchAvailableInstruments();
      if (res.instruments.length > 0) {
        const currentId = get().selectedInstrumentId;
        const stillExists = res.instruments.some((i) => i.id === currentId);
        set({
          instruments: res.instruments,
          instrumentsLoaded: true,
          dataSourceMode: res.mode,
          selectedInstrumentId: stillExists ? currentId : res.instruments[0].id,
        });
      }
    } catch {
      // Keep fallback core instruments list if backend is temporarily unreachable
    }
  },

  setInstrument: (instrumentId) => {
    const exists = get().instruments.some((i) => i.id === instrumentId);
    if (!exists) return;
    set({ selectedInstrumentId: instrumentId });
  },

  setTimeframe: (timeframe) => set({ timeframe }),
  setChartType: (chartType) => set({ chartType }),
  setDataSourceMode: (dataSourceMode) => set({ dataSourceMode }),
  setCandleCount: (candleCount) => set({ candleCount }),
  setCandleLoading: (isLoadingCandles, candlesError = null) =>
    set({ isLoadingCandles, candlesError }),
  setCrosshairMode: (crosshairMode) => set({ crosshairMode }),
  toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
  toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),

  getSelectedInstrument: () => {
    const { instruments, selectedInstrumentId } = get();
    return (
      instruments.find((i) => i.id === selectedInstrumentId) ??
      instruments[0] ??
      CORE_INSTRUMENTS[0]
    );
  },
}));