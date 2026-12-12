import type { Candle } from './market.js';

export type IndicatorPlotType = 'line' | 'histogram' | 'area';
export type IndicatorPaneType = 'overlay' | 'separate';
export type IndicatorLanguage = 'typescript' | 'javascript';

export interface IndicatorContext {
  candles: Candle[];
  inputs: Record<string, number>;
}

export interface IndicatorPlotPoint {
  /** Unix timestamp in UTC seconds matching Candle.time */
  time: number;
  value: number;
  /** Optional per-bar color (e.g. Supertrend flip or MACD histogram coloring) */
  color?: string;
}

export interface IndicatorOutput {
  name: string;
  type: IndicatorPlotType;
  pane: IndicatorPaneType;
  color?: string;
  lineWidth?: number;
  data: IndicatorPlotPoint[];
}

export interface IndicatorInputSchema {
  key: string;
  label: string;
  defaultValue: number;
  min?: number;
  max?: number;
  step?: number;
}

export interface IndicatorPlotStyleOverride {
  color: string;
  lineWidth: 1 | 2 | 3 | 4;
}

export interface IndicatorDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  isBuiltin: boolean;
  language: IndicatorLanguage;
  code: string;
  inputSchema: IndicatorInputSchema[];
  defaultPlotStyles: Record<string, IndicatorPlotStyleOverride>;
  createdAt: number;
  updatedAt: number;
}

export interface ActiveIndicatorInstance {
  instanceId: string;
  definitionId: string;
  name: string;
  enabled: boolean;
  inputs: Record<string, number>;
  /** Per-plot style overrides keyed by IndicatorOutput.name */
  plotStyles: Record<string, IndicatorPlotStyleOverride>;
}

export interface EvaluatedIndicatorResult {
  instanceId: string;
  outputs: IndicatorOutput[];
  error: string | null;
  executionMs: number;
}
