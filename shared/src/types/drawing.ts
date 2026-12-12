import type { Timeframe } from './market.js';

export type DrawingToolType =
  | 'crosshair'
  | 'cursor'
  | 'measure'
  | 'trendline'
  | 'ray'
  | 'info_line'
  | 'extended_line'
  | 'trend_angle'
  | 'horizontal_line'
  | 'horizontal_ray'
  | 'vertical_line'
  | 'crossline'
  | 'parallel_channel'
  | 'regression_trend'
  | 'rectangle'
  | 'fib_retracement'
  | 'fib_extension'
  | 'long_position'
  | 'short_position'
  | 'text'
  | 'brush'
  | 'highlighter'
  | 'arrow_marker'
  | 'arrow'
  | 'arrow_mark_up'
  | 'arrow_mark_down'
  | 'path'
  | 'circle'
  | 'ellipse'
  | 'rotated_rectangle'
  | 'polyline'
  | 'triangle'
  | 'arc'
  | 'curve'
  | 'double_curve';

export type DrawableToolType = Exclude<DrawingToolType, 'crosshair' | 'cursor' | 'measure'>;

export type DrawingLineStyle = 'solid' | 'dashed' | 'dotted';

export interface DrawingAnchor {
  /** Unix timestamp in UTC seconds */
  time: number;
  /** Market price level */
  price: number;
}

export interface DrawingStyle {
  color: string;
  lineWidth: 1 | 2 | 3 | 4;
  lineStyle: DrawingLineStyle;
  fillColor?: string;
  fillOpacity?: number;
  upColor?: string;
  downColor?: string;
  fontSize?: number;
}

export interface DrawingObject {
  id: string;
  instrument: string;
  timeframe: Timeframe;
  toolType: DrawableToolType;
  anchors: DrawingAnchor[];
  style: DrawingStyle;
  text?: string;
  visible: boolean;
  locked: boolean;
  createdAt: number;
  updatedAt: number;
}

export const DEFAULT_FIB_RETRACEMENT_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;
export const DEFAULT_FIB_EXTENSION_LEVELS = [0, 0.618, 1, 1.272, 1.618, 2.618] as const;

export const DEFAULT_DRAWING_STYLE: DrawingStyle = {
  color: '#38bdf8',
  lineWidth: 1,
  lineStyle: 'solid',
  fillColor: '#38bdf8',
  fillOpacity: 0.14,
  fontSize: 12,
};
