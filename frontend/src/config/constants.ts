export interface ChartThemePalette {
  background: string;
  panel: string;
  border: string;
  text: string;
  textMuted: string;
  grid: string;
  crosshair: string;
  bullColor: string;
  bearColor: string;
  accent: string;
}

export const DEFAULT_DARK_PALETTE: ChartThemePalette = {
  background: '#131722',
  panel: '#1e222d',
  border: '#2a2e39',
  text: '#d1d4dc',
  textMuted: '#787b86',
  grid: '#1e222d',
  crosshair: '#758696',
  bullColor: '#26a69a',
  bearColor: '#ef5350',
  accent: '#2962ff',
};

export type CrosshairModeSetting = 'normal' | 'magnet';

export interface DrawingToolItem {
  id: string;
  label: string;
  shortcut?: string;
  availableInPhase1: boolean;
  plannedPhase?: number;
}

export const DRAWING_TOOLS: readonly DrawingToolItem[] = [
  { id: 'crosshair', label: 'Crosshair', shortcut: 'Alt+C', availableInPhase1: true },
  { id: 'cursor', label: 'Magnet Crosshair', shortcut: 'Alt+M', availableInPhase1: true },
  { id: 'trendline', label: 'Trendline', availableInPhase1: false, plannedPhase: 5 },
  { id: 'hline', label: 'Horizontal Line', availableInPhase1: false, plannedPhase: 5 },
  { id: 'vline', label: 'Vertical Line', availableInPhase1: false, plannedPhase: 5 },
  { id: 'rectangle', label: 'Rectangle', availableInPhase1: false, plannedPhase: 5 },
  { id: 'fib_retracement', label: 'Fib Retracement', availableInPhase1: false, plannedPhase: 5 },
  { id: 'fib_extension', label: 'Fib Extension', availableInPhase1: false, plannedPhase: 5 },
  { id: 'text', label: 'Text Annotation', availableInPhase1: false, plannedPhase: 5 },
];