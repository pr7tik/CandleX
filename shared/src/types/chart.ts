export type ChartTheme = 'dark' | 'light';

/**
 * Primary chart type is always 'candlestick'.
 * Architecture supports 'bar' | 'line' | 'area' | 'heikin_ashi' via ChartSeriesAdapter.
 */
export type ChartType = 'candlestick' | 'bar' | 'line' | 'area' | 'heikin_ashi';

export type PriceScaleModeSetting = 'normal' | 'logarithmic' | 'percentage';

export type CrosshairModeSetting = 'normal' | 'magnet' | 'hidden';

export type ChartTimezoneSetting = 'UTC' | 'UTC-4' | 'UTC-5';

export interface ChartTimezoneOption {
  id: ChartTimezoneSetting;
  label: string;
  shortLabel: string;
  offsetMinutes: number;
}

export const CHART_TIMEZONE_OPTIONS: readonly ChartTimezoneOption[] = [
  { id: 'UTC-5', label: '(UTC-5) New York', shortLabel: 'UTC-5', offsetMinutes: -300 },
  { id: 'UTC-4', label: '(UTC-4) New York', shortLabel: 'UTC-4', offsetMinutes: -240 },
  { id: 'UTC', label: '(UTC) Coordinated Universal Time', shortLabel: 'UTC', offsetMinutes: 0 },
] as const;

export interface ChartSettings {
  theme: ChartTheme;
  backgroundColor: string;
  gridColor: string;
  textColor: string;
  bullishColor: string;
  bearishColor: string;
  bullishWickColor: string;
  bearishWickColor: string;
  bullishBorderColor: string;
  bearishBorderColor: string;
  crosshairColor: string;
  crosshairMode: CrosshairModeSetting;
  showGrid: boolean;
  cleanChart: boolean;
  autoScale: boolean;
  priceScaleMode: PriceScaleModeSetting;
  showQuickToolsBar: boolean;
  showPositionProgressLine: boolean;
  timezone: ChartTimezoneSetting;
  scrollSensitivity: number;
}

export const DARK_CHART_SETTINGS: ChartSettings = {
  theme: 'dark',
  backgroundColor: '#000000',
  gridColor: '#121215',
  textColor: '#787b86',
  bullishColor: '#10b981',
  bearishColor: '#ef4444',
  bullishWickColor: '#10b981',
  bearishWickColor: '#ef4444',
  bullishBorderColor: '#10b981',
  bearishBorderColor: '#ef4444',
  crosshairColor: '#5d606b',
  crosshairMode: 'normal',
  showGrid: true,
  cleanChart: false,
  autoScale: true,
  priceScaleMode: 'normal',
  showQuickToolsBar: true,
  showPositionProgressLine: true,
  timezone: 'UTC-5',
  scrollSensitivity: 1,
};

export const LIGHT_CHART_SETTINGS: ChartSettings = {
  theme: 'light',
  backgroundColor: '#ffffff',
  gridColor: '#e2e8f0',
  textColor: '#475569',
  bullishColor: '#059669',
  bearishColor: '#dc2626',
  bullishWickColor: '#059669',
  bearishWickColor: '#dc2626',
  bullishBorderColor: '#059669',
  bearishBorderColor: '#dc2626',
  crosshairColor: '#64748b',
  crosshairMode: 'normal',
  showGrid: true,
  cleanChart: false,
  autoScale: true,
  priceScaleMode: 'normal',
  showQuickToolsBar: true,
  showPositionProgressLine: true,
  timezone: 'UTC-5',
  scrollSensitivity: 1,
};
