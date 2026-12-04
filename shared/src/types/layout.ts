import type { ChartSettings, ChartType } from './chart.js';
import type { DrawingObject } from './drawing.js';
import type { ActiveIndicatorInstance, IndicatorInputSchema, IndicatorLanguage, IndicatorPlotStyleOverride } from './indicator.js';
import type { Timeframe } from './market.js';

export interface AuthUser {
  id: string;
  userId: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUser;
}

export interface WatchlistsSnapshot {
  watchlistIds: string[];
  redlistIds: string[];
}

export interface SavedIndicatorRecord {
  id: string;
  name: string;
  shortName: string;
  description: string;
  language: IndicatorLanguage;
  code: string;
  inputSchema: IndicatorInputSchema[];
  defaultPlotStyles: Record<string, IndicatorPlotStyleOverride>;
  createdAt: number;
  updatedAt: number;
}

export interface ChartLayoutSummary {
  id: string;
  name: string;
  instrument: string;
  timeframe: Timeframe;
  chartType: ChartType;
  createdAt: string;
  updatedAt: string;
}

export interface ChartLayoutSnapshot extends ChartLayoutSummary {
  settings: ChartSettings;
  watchlist: WatchlistsSnapshot;
  indicators: ActiveIndicatorInstance[];
  drawings: DrawingObject[];
}

export interface CreateLayoutPayload {
  name: string;
  instrument: string;
  timeframe: Timeframe;
  chartType: ChartType;
  settings: ChartSettings;
  watchlist: WatchlistsSnapshot;
  indicators: ActiveIndicatorInstance[];
  drawings: DrawingObject[];
}

export type SaveLayoutPayload = Omit<CreateLayoutPayload, 'name'> & {
  name?: string;
};
