import { create } from 'zustand';
import type {
  ChartDrawing,
  DrawingStyle,
  DrawingToolType,
  Timeframe,
} from '@charting/shared';

const STORAGE_KEY = 'chartflow_drawings_v1';
const MAX_HISTORY = 50;

export function drawingScopeKey(instrument: string, timeframe: Timeframe | string): string {
  return `${instrument}:${timeframe}`;
}

function loadDrawingsMap(): Record<string, ChartDrawing[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ChartDrawing[]>;
  } catch {
    return {};
  }
}

function persistDrawingsMap(map: Record<string, ChartDrawing[]>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

interface HistoryStacks {
  past: ChartDrawing[][];
  future: ChartDrawing[][];
}

interface DrawingStoreState {
  activeTool: DrawingToolType;
  magnetEnabled: boolean;
  selectedDrawingId: string | null;
  drawingsByScope: Record<string, ChartDrawing[]>;
  historyByScope: Record<string, HistoryStacks>;
  defaultColor: string;
  defaultLineWidth: 1 | 2 | 3 | 4;

  setActiveTool: (tool: DrawingToolType) => void;
  toggleMagnet: () => void;
  selectDrawing: (id: string | null) => void;
  getDrawingsForScope: (instrument: string, timeframe: Timeframe) => ChartDrawing[];

  addDrawing: (drawing: ChartDrawing, recordHistory?: boolean) => void;
  updateDrawing: (
    instrument: string,
    timeframe: Timeframe,
    id: string,
    patch: Partial<Omit<ChartDrawing, 'id' | 'instrument' | 'timeframe'>>,
    recordHistory?: boolean,
  ) => void;
  updateDrawingStyle: (
    instrument: string,
    timeframe: Timeframe,
    id: string,
    stylePatch: Partial<DrawingStyle>,
  ) => void;
  pushHistorySnapshot: (instrument: string, timeframe: Timeframe, snapshot: ChartDrawing[]) => void;
  deleteDrawing: (instrument: string, timeframe: Timeframe, id: string) => void;
  clearScopeDrawings: (instrument: string, timeframe: Timeframe) => void;

  undo: (instrument: string, timeframe: Timeframe) => void;
  redo: (instrument: string, timeframe: Timeframe) => void;
  canUndo: (instrument: string, timeframe: Timeframe) => boolean;
  canRedo: (instrument: string, timeframe: Timeframe) => boolean;
}

export const useDrawingStore = create<DrawingStoreState>((set, get) => ({
  activeTool: 'crosshair',
  magnetEnabled: false,
  selectedDrawingId: null,
  drawingsByScope: loadDrawingsMap(),
  historyByScope: {},
  defaultColor: '#2962ff',
  defaultLineWidth: 2,

  setActiveTool: (activeTool) => set({ activeTool }),
  toggleMagnet: () => set((s) => ({ magnetEnabled: !s.magnetEnabled })),
  selectDrawing: (selectedDrawingId) => set({ selectedDrawingId }),

  getDrawingsForScope: (instrument, timeframe) => {
    const key = drawingScopeKey(instrument, timeframe);
    return get().drawingsByScope[key] ?? [];
  },

  pushHistorySnapshot: (instrument, timeframe, snapshot) => {
    const key = drawingScopeKey(instrument, timeframe);
    set((state) => {
      const prevHist = state.historyByScope[key] ?? { past: [], future: [] };
      const nextPast = [...prevHist.past, snapshot].slice(-MAX_HISTORY);
      return {
        historyByScope: {
          ...state.historyByScope,
          [key]: { past: nextPast, future: [] },
        },
      };
    });
  },

  addDrawing: (drawing, recordHistory = true) => {
    const key = drawingScopeKey(drawing.instrument, drawing.timeframe);
    set((state) => {
      const current = state.drawingsByScope[key] ?? [];
      const nextList = [...current, drawing];
      const nextMap = { ...state.drawingsByScope, [key]: nextList };
      persistDrawingsMap(nextMap);

      const prevHist = state.historyByScope[key] ?? { past: [], future: [] };
      const nextHist = recordHistory
        ? { past: [...prevHist.past, current].slice(-MAX_HISTORY), future: [] }
        : prevHist;

      return {
        drawingsByScope: nextMap,
        selectedDrawingId: drawing.id,
        historyByScope: { ...state.historyByScope, [key]: nextHist },
      };
    });
  },

  updateDrawing: (instrument, timeframe, id, patch, recordHistory = true) => {
    const key = drawingScopeKey(instrument, timeframe);
    set((state) => {
      const current = state.drawingsByScope[key] ?? [];
      const nextList = current.map((d) =>
        d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d,
      );
      const nextMap = { ...state.drawingsByScope, [key]: nextList };
      persistDrawingsMap(nextMap);

      const prevHist = state.historyByScope[key] ?? { past: [], future: [] };
      const nextHist = recordHistory
        ? { past: [...prevHist.past, current].slice(-MAX_HISTORY), future: [] }
        : prevHist;

      return {
        drawingsByScope: nextMap,
        historyByScope: { ...state.historyByScope, [key]: nextHist },
      };
    });
  },

  updateDrawingStyle: (instrument, timeframe, id, stylePatch) => {
    const key = drawingScopeKey(instrument, timeframe);
    const current = get().drawingsByScope[key] ?? [];
    const target = current.find((d) => d.id === id);
    if (!target) return;

    get().updateDrawing(
      instrument,
      timeframe,
      id,
      { style: { ...target.style, ...stylePatch } },
      true,
    );
  },

  deleteDrawing: (instrument, timeframe, id) => {
    const key = drawingScopeKey(instrument, timeframe);
    set((state) => {
      const current = state.drawingsByScope[key] ?? [];
      const nextList = current.filter((d) => d.id !== id);
      const nextMap = { ...state.drawingsByScope, [key]: nextList };
      persistDrawingsMap(nextMap);

      const prevHist = state.historyByScope[key] ?? { past: [], future: [] };
      return {
        drawingsByScope: nextMap,
        selectedDrawingId:
          state.selectedDrawingId === id ? null : state.selectedDrawingId,
        historyByScope: {
          ...state.historyByScope,
          [key]: {
            past: [...prevHist.past, current].slice(-MAX_HISTORY),
            future: [],
          },
        },
      };
    });
  },

  clearScopeDrawings: (instrument, timeframe) => {
    const key = drawingScopeKey(instrument, timeframe);
    set((state) => {
      const current = state.drawingsByScope[key] ?? [];
      if (current.length === 0) return state;

      const nextMap = { ...state.drawingsByScope, [key]: [] };
      persistDrawingsMap(nextMap);

      const prevHist = state.historyByScope[key] ?? { past: [], future: [] };
      return {
        drawingsByScope: nextMap,
        selectedDrawingId: null,
        historyByScope: {
          ...state.historyByScope,
          [key]: {
            past: [...prevHist.past, current].slice(-MAX_HISTORY),
            future: [],
          },
        },
      };
    });
  },

  undo: (instrument, timeframe) => {
    const key = drawingScopeKey(instrument, timeframe);
    set((state) => {
      const hist = state.historyByScope[key];
      if (!hist || hist.past.length === 0) return state;

      const current = state.drawingsByScope[key] ?? [];
      const previous = hist.past[hist.past.length - 1];
      const nextPast = hist.past.slice(0, -1);
      const nextFuture = [current, ...hist.future].slice(0, MAX_HISTORY);

      const nextMap = { ...state.drawingsByScope, [key]: previous };
      persistDrawingsMap(nextMap);

      return {
        drawingsByScope: nextMap,
        selectedDrawingId: null,
        historyByScope: {
          ...state.historyByScope,
          [key]: { past: nextPast, future: nextFuture },
        },
      };
    });
  },

  redo: (instrument, timeframe) => {
    const key = drawingScopeKey(instrument, timeframe);
    set((state) => {
      const hist = state.historyByScope[key];
      if (!hist || hist.future.length === 0) return state;

      const current = state.drawingsByScope[key] ?? [];
      const next = hist.future[0];
      const nextFuture = hist.future.slice(1);
      const nextPast = [...hist.past, current].slice(-MAX_HISTORY);

      const nextMap = { ...state.drawingsByScope, [key]: next };
      persistDrawingsMap(nextMap);

      return {
        drawingsByScope: nextMap,
        selectedDrawingId: null,
        historyByScope: {
          ...state.historyByScope,
          [key]: { past: nextPast, future: nextFuture },
        },
      };
    });
  },

  canUndo: (instrument, timeframe) => {
    const key = drawingScopeKey(instrument, timeframe);
    return (get().historyByScope[key]?.past.length ?? 0) > 0;
  },

  canRedo: (instrument, timeframe) => {
    const key = drawingScopeKey(instrument, timeframe);
    return (get().historyByScope[key]?.future.length ?? 0) > 0;
  },
}));