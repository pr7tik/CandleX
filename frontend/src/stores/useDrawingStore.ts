import { create } from 'zustand';
import {
  DEFAULT_DRAWING_STYLE,
  type DrawableToolType,
  type DrawingAnchor,
  type DrawingObject,
  type DrawingStyle,
  type DrawingToolType,
  type Timeframe,
} from '@candlex/shared';

const DRAWINGS_STORAGE_KEY = 'candlex.drawings.v1';
const MAGNET_STORAGE_KEY = 'candlex.magnet.v1';
const FAVORITE_TOOLS_STORAGE_KEY = 'candlex.favoriteTools.v1';
const QUICK_BAR_POS_STORAGE_KEY = 'candlex.quickToolsPos.v1';
const ALWAYS_REMOVE_LOCKED_STORAGE_KEY = 'candlex.alwaysRemoveLocked.v1';
const MAX_HISTORY_DEPTH = 50;

export const DEFAULT_FAVORITE_TOOLS: DrawableToolType[] = [
  'trendline',
  'rectangle',
  'long_position',
  'short_position',
  'fib_retracement',
];

const VALID_DRAWABLE_TOOLS = new Set<DrawableToolType>([
  'trendline',
  'vertical_line',
  'rectangle',
  'fib_retracement',
  'fib_extension',
  'long_position',
  'short_position',
  'text',
  'brush',
  'highlighter',
  'arrow_marker',
  'arrow',
  'path',
  'circle',
  'ellipse',
]);

function loadFavoriteTools(): DrawableToolType[] {
  try {
    const raw = localStorage.getItem(FAVORITE_TOOLS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_FAVORITE_TOOLS];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_FAVORITE_TOOLS];
    return parsed.filter(
      (item): item is DrawableToolType =>
        typeof item === 'string' && VALID_DRAWABLE_TOOLS.has(item as DrawableToolType),
    );
  } catch {
    return [...DEFAULT_FAVORITE_TOOLS];
  }
}

function persistFavoriteTools(tools: readonly DrawableToolType[]): void {
  try {
    localStorage.setItem(FAVORITE_TOOLS_STORAGE_KEY, JSON.stringify(tools));
  } catch {
    // Ignore storage quota errors
  }
}

function loadQuickToolsPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(QUICK_BAR_POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

function persistQuickToolsPos(pos: { x: number; y: number } | null): void {
  try {
    if (pos === null) {
      localStorage.removeItem(QUICK_BAR_POS_STORAGE_KEY);
    } else {
      localStorage.setItem(QUICK_BAR_POS_STORAGE_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadAlwaysRemoveLocked(): boolean {
  try {
    return localStorage.getItem(ALWAYS_REMOVE_LOCKED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistAlwaysRemoveLocked(value: boolean): void {
  try {
    localStorage.setItem(ALWAYS_REMOVE_LOCKED_STORAGE_KEY, String(value));
  } catch {
    // Ignore storage quota errors
  }
}

export type MagnetIntensity = 'weak' | 'medium' | 'strong';
export type CursorVariant = 'crosshair' | 'cursor';

interface StoredMagnetPrefs {
  enabled: boolean;
  intensity: MagnetIntensity;
}

function loadMagnetPrefs(): StoredMagnetPrefs {
  try {
    const raw = localStorage.getItem(MAGNET_STORAGE_KEY);
    if (!raw) return { enabled: false, intensity: 'weak' };
    const parsed = JSON.parse(raw) as Partial<StoredMagnetPrefs>;
    const intensity: MagnetIntensity =
      parsed.intensity === 'weak' || parsed.intensity === 'medium' || parsed.intensity === 'strong'
        ? parsed.intensity
        : 'weak';
    return {
      enabled: Boolean(parsed.enabled),
      intensity,
    };
  } catch {
    return { enabled: false, intensity: 'weak' };
  }
}

function persistMagnetPrefs(prefs: StoredMagnetPrefs): void {
  try {
    localStorage.setItem(MAGNET_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDrawingChartKey(instrument: string, timeframe: Timeframe): string {
  return `${instrument}:${timeframe}`;
}

function loadStoredDrawings(): Record<string, DrawingObject[]> {
  try {
    const raw = localStorage.getItem(DRAWINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DrawingObject[]>;
    if (!parsed || typeof parsed !== 'object') return {};

    const cleaned: Record<string, DrawingObject[]> = {};
    for (const [key, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        cleaned[key] = list.filter((item) => item && VALID_DRAWABLE_TOOLS.has(item.toolType));
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function persistDrawings(map: Record<string, DrawingObject[]>): void {
  try {
    localStorage.setItem(DRAWINGS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function cloneDrawings(list: DrawingObject[]): DrawingObject[] {
  return list.map((d) => ({
    ...d,
    anchors: d.anchors.map((a) => ({ ...a })),
    style: { ...d.style },
  }));
}

interface DrawingState {
  activeTool: DrawingToolType;
  cursorVariant: CursorVariant;
  drawingsByChartKey: Record<string, DrawingObject[]>;
  undoStackByChartKey: Record<string, DrawingObject[][]>;
  redoStackByChartKey: Record<string, DrawingObject[][]>;
  selectedDrawingId: string | null;
  hideAllDrawings: boolean;
  objectsPanelOpen: boolean;
  defaultStyle: DrawingStyle;
  editingTextDrawingId: string | null;
  magnetEnabled: boolean;
  magnetIntensity: MagnetIntensity;
  favoriteTools: DrawableToolType[];
  quickToolsBarPos: { x: number; y: number } | null;
  alwaysRemoveLockedDrawings: boolean;

  setActiveTool: (tool: DrawingToolType) => void;
  setCursorVariant: (variant: CursorVariant) => void;
  selectDrawing: (id: string | null) => void;
  setHideAllDrawings: (hide: boolean) => void;
  toggleHideAllDrawings: () => void;
  setObjectsPanelOpen: (open: boolean) => void;
  setEditingTextDrawingId: (id: string | null) => void;
  updateDefaultStyle: (partial: Partial<DrawingStyle>) => void;
  toggleMagnet: () => void;
  setMagnetMode: (enabled: boolean, intensity?: MagnetIntensity) => void;
  toggleFavoriteTool: (tool: DrawableToolType) => void;
  reorderFavoriteTool: (fromIndex: number, toIndex: number) => void;
  setQuickToolsBarPos: (pos: { x: number; y: number } | null) => void;
  toggleAlwaysRemoveLockedDrawings: () => void;

  createDrawing: (params: {
    instrument: string;
    timeframe: Timeframe;
    toolType: DrawableToolType;
    anchors: DrawingAnchor[];
    text?: string;
    style?: Partial<DrawingStyle>;
  }) => DrawingObject;

  pushUndoSnapshot: (chartKey: string, snapshot?: DrawingObject[]) => void;

  updateDrawing: (
    chartKey: string,
    id: string,
    updater: (drawing: DrawingObject) => DrawingObject,
    recordHistory?: boolean,
  ) => void;

  updateDrawingStyle: (
    chartKey: string,
    id: string,
    stylePatch: Partial<DrawingStyle>,
  ) => void;

  deleteDrawing: (chartKey: string, id: string) => void;
  toggleDrawingVisibility: (chartKey: string, id: string) => void;
  toggleDrawingLock: (chartKey: string, id: string) => void;
  clearChartDrawings: (chartKey: string, includeLocked?: boolean) => void;
  replaceAllDrawings: (drawingsByChartKey: Record<string, DrawingObject[]>) => void;
  undo: (chartKey: string) => void;
  redo: (chartKey: string) => void;
}

export const useDrawingStore = create<DrawingState>((set, get) => {
  const initialMagnet = loadMagnetPrefs();
  return {
  activeTool: 'crosshair',
  cursorVariant: 'crosshair',
  drawingsByChartKey: loadStoredDrawings(),
  undoStackByChartKey: {},
  redoStackByChartKey: {},
  selectedDrawingId: null,
  hideAllDrawings: false,
  objectsPanelOpen: false,
  defaultStyle: { ...DEFAULT_DRAWING_STYLE },
  editingTextDrawingId: null,
  magnetEnabled: initialMagnet.enabled,
  magnetIntensity: initialMagnet.intensity,
  favoriteTools: loadFavoriteTools(),
  quickToolsBarPos: loadQuickToolsPos(),
  alwaysRemoveLockedDrawings: loadAlwaysRemoveLocked(),

  setActiveTool: (activeTool) =>
    set((state) => ({
      activeTool,
      cursorVariant:
        activeTool === 'crosshair' || activeTool === 'cursor' ? activeTool : state.cursorVariant,
    })),
  setCursorVariant: (cursorVariant) =>
    set({
      cursorVariant,
      activeTool: cursorVariant,
    }),
  selectDrawing: (selectedDrawingId) => set({ selectedDrawingId }),
  setHideAllDrawings: (hideAllDrawings) => set({ hideAllDrawings }),
  toggleHideAllDrawings: () =>
    set((state) => ({ hideAllDrawings: !state.hideAllDrawings })),
  setObjectsPanelOpen: (objectsPanelOpen) => set({ objectsPanelOpen }),
  setEditingTextDrawingId: (editingTextDrawingId) => set({ editingTextDrawingId }),
  updateDefaultStyle: (partial) =>
    set((state) => ({ defaultStyle: { ...state.defaultStyle, ...partial } })),
  toggleAlwaysRemoveLockedDrawings: () =>
    set((state) => {
      const next = !state.alwaysRemoveLockedDrawings;
      persistAlwaysRemoveLocked(next);
      return { alwaysRemoveLockedDrawings: next };
    }),

  createDrawing: ({ instrument, timeframe, toolType, anchors, text, style }) => {
    const chartKey = getDrawingChartKey(instrument, timeframe);
    const now = Date.now();
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `drw_${now}_${Math.random().toString(36).slice(2, 8)}`;

    const drawing: DrawingObject = {
      id,
      instrument,
      timeframe,
      toolType,
      anchors: anchors.map((a) => ({ ...a })),
      style: { ...get().defaultStyle, ...style },
      ...(text !== undefined ? { text } : {}),
      visible: true,
      locked: false,
      createdAt: now,
      updatedAt: now,
    };

    set((state) => {
      const current = state.drawingsByChartKey[chartKey] ?? [];
      const undoStack = [...(state.undoStackByChartKey[chartKey] ?? []), cloneDrawings(current)].slice(
        -MAX_HISTORY_DEPTH,
      );
      const nextList = [...current, drawing];
      const nextMap = { ...state.drawingsByChartKey, [chartKey]: nextList };
      persistDrawings(nextMap);

      return {
        drawingsByChartKey: nextMap,
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: undoStack },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: [] },
        selectedDrawingId: drawing.id,
      };
    });

    return drawing;
  },

  pushUndoSnapshot: (chartKey, explicitSnapshot) =>
    set((state) => {
      const snap = explicitSnapshot ?? state.drawingsByChartKey[chartKey] ?? [];
      const undoStack = [...(state.undoStackByChartKey[chartKey] ?? []), cloneDrawings(snap)].slice(
        -MAX_HISTORY_DEPTH,
      );
      return {
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: undoStack },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: [] },
      };
    }),

  updateDrawing: (chartKey, id, updater, recordHistory = true) =>
    set((state) => {
      const current = state.drawingsByChartKey[chartKey] ?? [];
      const idx = current.findIndex((d) => d.id === id);
      if (idx === -1) return state;

      const updated = updater(current[idx]);
      const nextList = current.slice();
      nextList[idx] = { ...updated, updatedAt: Date.now() };

      const nextMap = { ...state.drawingsByChartKey, [chartKey]: nextList };
      persistDrawings(nextMap);

      if (!recordHistory) {
        return { drawingsByChartKey: nextMap };
      }

      const undoStack = [...(state.undoStackByChartKey[chartKey] ?? []), cloneDrawings(current)].slice(
        -MAX_HISTORY_DEPTH,
      );
      return {
        drawingsByChartKey: nextMap,
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: undoStack },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: [] },
      };
    }),

  updateDrawingStyle: (chartKey, id, stylePatch) => {
    get().updateDrawing(
      chartKey,
      id,
      (d) => ({
        ...d,
        style: { ...d.style, ...stylePatch },
      }),
      true,
    );
  },

  deleteDrawing: (chartKey, id) =>
    set((state) => {
      const current = state.drawingsByChartKey[chartKey] ?? [];
      const target = current.find((d) => d.id === id);
      if (!target || target.locked) return state;

      const undoStack = [...(state.undoStackByChartKey[chartKey] ?? []), cloneDrawings(current)].slice(
        -MAX_HISTORY_DEPTH,
      );
      const nextList = current.filter((d) => d.id !== id);
      const nextMap = { ...state.drawingsByChartKey, [chartKey]: nextList };
      persistDrawings(nextMap);

      return {
        drawingsByChartKey: nextMap,
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: undoStack },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: [] },
        selectedDrawingId: state.selectedDrawingId === id ? null : state.selectedDrawingId,
        editingTextDrawingId:
          state.editingTextDrawingId === id ? null : state.editingTextDrawingId,
      };
    }),

  toggleDrawingVisibility: (chartKey, id) => {
    get().updateDrawing(
      chartKey,
      id,
      (d) => ({ ...d, visible: !d.visible }),
      true,
    );
  },

  toggleDrawingLock: (chartKey, id) => {
    get().updateDrawing(
      chartKey,
      id,
      (d) => ({ ...d, locked: !d.locked }),
      true,
    );
  },

  clearChartDrawings: (chartKey, includeLocked) =>
    set((state) => {
      const current = state.drawingsByChartKey[chartKey] ?? [];
      if (current.length === 0) return state;

      const removeLocked = includeLocked ?? state.alwaysRemoveLockedDrawings;
      const remaining = removeLocked ? [] : current.filter((d) => d.locked);
      if (remaining.length === current.length) return state;

      const undoStack = [...(state.undoStackByChartKey[chartKey] ?? []), cloneDrawings(current)].slice(
        -MAX_HISTORY_DEPTH,
      );
      const nextMap = { ...state.drawingsByChartKey, [chartKey]: remaining };
      persistDrawings(nextMap);

      return {
        drawingsByChartKey: nextMap,
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: undoStack },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: [] },
        selectedDrawingId: null,
        editingTextDrawingId: null,
      };
    }),

  replaceAllDrawings: (drawingsByChartKey) =>
    set(() => {
      const cloned: Record<string, DrawingObject[]> = {};
      for (const [key, list] of Object.entries(drawingsByChartKey)) {
        cloned[key] = cloneDrawings(list);
      }
      persistDrawings(cloned);
      return {
        drawingsByChartKey: cloned,
        undoStackByChartKey: {},
        redoStackByChartKey: {},
        selectedDrawingId: null,
        editingTextDrawingId: null,
      };
    }),

  undo: (chartKey) =>
    set((state) => {
      const undoStack = state.undoStackByChartKey[chartKey] ?? [];
      if (undoStack.length === 0) return state;

      const current = state.drawingsByChartKey[chartKey] ?? [];
      const previous = undoStack[undoStack.length - 1];
      const nextUndo = undoStack.slice(0, -1);
      const nextRedo = [...(state.redoStackByChartKey[chartKey] ?? []), cloneDrawings(current)].slice(
        -MAX_HISTORY_DEPTH,
      );

      const nextMap = { ...state.drawingsByChartKey, [chartKey]: cloneDrawings(previous) };
      persistDrawings(nextMap);

      return {
        drawingsByChartKey: nextMap,
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: nextUndo },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: nextRedo },
        selectedDrawingId: null,
        editingTextDrawingId: null,
      };
    }),

  redo: (chartKey) =>
    set((state) => {
      const redoStack = state.redoStackByChartKey[chartKey] ?? [];
      if (redoStack.length === 0) return state;

      const current = state.drawingsByChartKey[chartKey] ?? [];
      const nextState = redoStack[redoStack.length - 1];
      const nextRedo = redoStack.slice(0, -1);
      const nextUndo = [...(state.undoStackByChartKey[chartKey] ?? []), cloneDrawings(current)].slice(
        -MAX_HISTORY_DEPTH,
      );

      const nextMap = { ...state.drawingsByChartKey, [chartKey]: cloneDrawings(nextState) };
      persistDrawings(nextMap);

      return {
        drawingsByChartKey: nextMap,
        undoStackByChartKey: { ...state.undoStackByChartKey, [chartKey]: nextUndo },
        redoStackByChartKey: { ...state.redoStackByChartKey, [chartKey]: nextRedo },
        selectedDrawingId: null,
        editingTextDrawingId: null,
      };
    }),

  toggleMagnet: () =>
    set((state) => {
      const nextEnabled = !state.magnetEnabled;
      persistMagnetPrefs({ enabled: nextEnabled, intensity: state.magnetIntensity });
      return { magnetEnabled: nextEnabled };
    }),

  setMagnetMode: (enabled, intensity) =>
    set((state) => {
      const nextIntensity = intensity ?? state.magnetIntensity;
      persistMagnetPrefs({ enabled, intensity: nextIntensity });
      return { magnetEnabled: enabled, magnetIntensity: nextIntensity };
    }),

  toggleFavoriteTool: (tool) =>
    set((state) => {
      const exists = state.favoriteTools.includes(tool);
      const next = exists
        ? state.favoriteTools.filter((t) => t !== tool)
        : [...state.favoriteTools, tool];
      persistFavoriteTools(next);
      return { favoriteTools: next };
    }),

  reorderFavoriteTool: (fromIndex, toIndex) =>
    set((state) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.favoriteTools.length ||
        toIndex >= state.favoriteTools.length
      ) {
        return state;
      }
      const next = state.favoriteTools.slice();
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      persistFavoriteTools(next);
      return { favoriteTools: next };
    }),

  setQuickToolsBarPos: (quickToolsBarPos) =>
    set(() => {
      persistQuickToolsPos(quickToolsBarPos);
      return { quickToolsBarPos };
    }),
  };
});
