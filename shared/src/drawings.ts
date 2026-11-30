export type DrawingToolType =
  | 'crosshair'
  | 'cursor'
  | 'trendline'
  | 'hline'
  | 'vline'
  | 'rectangle'
  | 'fib_retracement'
  | 'fib_extension'
  | 'text';

export type DrawableShapeType = Exclude<DrawingToolType, 'crosshair' | 'cursor'>;

export interface DrawingPoint {
  /** UTC Unix timestamp in seconds */
  time: number;
  price: number;
}

export interface DrawingStyle {
  color: string;
  lineWidth: 1 | 2 | 3 | 4;
  fillOpacity?: number;
  text?: string;
  fontSize?: number;
  fibLevels?: number[];
}

export interface ChartDrawing {
  id: string;
  instrument: string;
  timeframe: string;
  toolType: DrawableShapeType;
  points: DrawingPoint[];
  style: DrawingStyle;
  visible: boolean;
  locked: boolean;
  createdAt: number;
  updatedAt: number;
}