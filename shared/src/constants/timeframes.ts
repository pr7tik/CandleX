import type { OandaGranularity, Timeframe } from '../types/market.js';

export interface TimeframeConfig {
  id: Timeframe;
  label: string;
  granularity: OandaGranularity;
  seconds: number;
}

export const TIMEFRAMES: readonly TimeframeConfig[] = [
  { id: '1m', label: '1m', granularity: 'M1', seconds: 60 },
  { id: '5m', label: '5m', granularity: 'M5', seconds: 300 },
  { id: '15m', label: '15m', granularity: 'M15', seconds: 900 },
  { id: '30m', label: '30m', granularity: 'M30', seconds: 1800 },
  { id: '1h', label: '1h', granularity: 'H1', seconds: 3600 },
  { id: '4h', label: '4h', granularity: 'H4', seconds: 14400 },
  { id: '1D', label: '1D', granularity: 'D', seconds: 86400 },
  { id: '1W', label: '1W', granularity: 'W', seconds: 604800 },
  { id: '1M', label: '1M', granularity: 'M', seconds: 2592000 },
] as const;

export const TIMEFRAME_MAP: Record<Timeframe, TimeframeConfig> = Object.fromEntries(
  TIMEFRAMES.map((tf) => [tf.id, tf]),
) as Record<Timeframe, TimeframeConfig>;

export function getTimeframeConfig(timeframe: Timeframe): TimeframeConfig {
  return TIMEFRAME_MAP[timeframe];
}

export function isValidTimeframe(value: string): value is Timeframe {
  return Object.prototype.hasOwnProperty.call(TIMEFRAME_MAP, value);
}
