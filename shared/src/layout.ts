export type ChartType = 'candlestick' | 'bar' | 'line' | 'area' | 'heikin_ashi';

export type ChartTheme = 'dark' | 'light';

export type CrosshairLineStyle = 'solid' | 'dashed' | 'dotted';

export interface ChartSettings {
  theme: ChartTheme;
  bullColor: string;
  bearColor: string;
  bgColor: string;
  gridColor: string;
  textColor: string;
  crosshairColor: string;
  crosshairStyle: CrosshairLineStyle;
}