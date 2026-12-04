export type ChartTheme = 'dark' | 'light';

/**
 * Primary chart type is always 'candlestick'.
 * Architecture supports 'bar' | 'line' | 'area' | 'heikin_ashi' via ChartSeriesAdapter.
 */
export type ChartType = 'candlestick' | 'bar' | 'line' | 'area' | 'heikin_ashi';

export type PriceScaleModeSetting = 'normal' | 'logarithmic' | 'percentage';

export type CrosshairModeSetting = 'normal' | 'magnet' | 'hidden';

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
  autoScale: false,
  priceScaleMode: 'normal',
  showQuickToolsBar: true,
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
  autoScale: false,
  priceScaleMode: 'normal',
  showQuickToolsBar: true,
};
