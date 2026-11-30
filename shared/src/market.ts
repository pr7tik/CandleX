export type Timeframe =
  | '1m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '4h'
  | '1D'
  | '1W'
  | '1M';

export type OandaGranularity =
  | 'M1'
  | 'M5'
  | 'M15'
  | 'M30'
  | 'H1'
  | 'H4'
  | 'D'
  | 'W'
  | 'M';

export type InstrumentCategory = 'FOREX' | 'METALS' | 'CRYPTO' | 'OTHER';

export type DataSourceMode =
  | 'sample-phase1'
  | 'mock-dev'
  | 'oanda-practice'
  | 'oanda-live';

export interface Instrument {
  /** OANDA canonical identifier, e.g. EUR_USD, XAU_USD, BTC_USD */
  id: string;
  /** Human-readable display symbol, e.g. EUR/USD */
  displayName: string;
  description: string;
  category: InstrumentCategory;
  /** Decimal places for price formatting */
  displayPrecision: number;
  /** Minimum price increment derived from displayPrecision */
  minMove: number;
}

export interface Candle {
  /** UTC Unix timestamp in SECONDS (required by Lightweight Charts UTCTimestamp) */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** OANDA candle tick volume (number of price ticks, not exchange volume) */
  volume: number;
  /** Whether the candle is finalized/closed */
  complete: boolean;
}

export interface OhlcSnapshot {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number;
  changePercent: number;
  isHovering: boolean;
}

export interface TimeframeMeta {
  id: Timeframe;
  label: string;
  oandaGranularity: OandaGranularity;
  seconds: number;
}

export const TIMEFRAMES: readonly TimeframeMeta[] = [
  { id: '1m', label: '1m', oandaGranularity: 'M1', seconds: 60 },
  { id: '5m', label: '5m', oandaGranularity: 'M5', seconds: 300 },
  { id: '15m', label: '15m', oandaGranularity: 'M15', seconds: 900 },
  { id: '30m', label: '30m', oandaGranularity: 'M30', seconds: 1800 },
  { id: '1h', label: '1h', oandaGranularity: 'H1', seconds: 3600 },
  { id: '4h', label: '4h', oandaGranularity: 'H4', seconds: 14400 },
  { id: '1D', label: '1D', oandaGranularity: 'D', seconds: 86400 },
  { id: '1W', label: '1W', oandaGranularity: 'W', seconds: 604800 },
  { id: '1M', label: '1M', oandaGranularity: 'M', seconds: 2592000 },
] as const;

export const TIMEFRAME_MAP: Record<Timeframe, TimeframeMeta> = Object.fromEntries(
  TIMEFRAMES.map((tf) => [tf.id, tf]),
) as Record<Timeframe, TimeframeMeta>;

/**
 * Core target instruments using exact OANDA v20 identifiers.
 * In Phase 2, actual availability is dynamically queried from the user's OANDA account.
 */
export const CORE_INSTRUMENTS: readonly Instrument[] = [
  { id: 'EUR_USD', displayName: 'EUR/USD', description: 'Euro / US Dollar', category: 'FOREX', displayPrecision: 5, minMove: 0.00001 },
  { id: 'GBP_USD', displayName: 'GBP/USD', description: 'British Pound / US Dollar', category: 'FOREX', displayPrecision: 5, minMove: 0.00001 },
  { id: 'USD_JPY', displayName: 'USD/JPY', description: 'US Dollar / Japanese Yen', category: 'FOREX', displayPrecision: 3, minMove: 0.001 },
  { id: 'AUD_USD', displayName: 'AUD/USD', description: 'Australian Dollar / US Dollar', category: 'FOREX', displayPrecision: 5, minMove: 0.00001 },
  { id: 'NZD_USD', displayName: 'NZD/USD', description: 'New Zealand Dollar / US Dollar', category: 'FOREX', displayPrecision: 5, minMove: 0.00001 },
  { id: 'USD_CAD', displayName: 'USD/CAD', description: 'US Dollar / Canadian Dollar', category: 'FOREX', displayPrecision: 5, minMove: 0.00001 },
  { id: 'USD_CHF', displayName: 'USD/CHF', description: 'US Dollar / Swiss Franc', category: 'FOREX', displayPrecision: 5, minMove: 0.00001 },
  { id: 'XAU_USD', displayName: 'XAU/USD', description: 'Gold / US Dollar', category: 'METALS', displayPrecision: 2, minMove: 0.01 },
  { id: 'XAG_USD', displayName: 'XAG/USD', description: 'Silver / US Dollar', category: 'METALS', displayPrecision: 4, minMove: 0.0001 },
  { id: 'BTC_USD', displayName: 'BTC/USD', description: 'Bitcoin / US Dollar', category: 'CRYPTO', displayPrecision: 2, minMove: 0.01 },
  { id: 'ETH_USD', displayName: 'ETH/USD', description: 'Ethereum / US Dollar', category: 'CRYPTO', displayPrecision: 2, minMove: 0.01 },
] as const;

export const CORE_INSTRUMENT_MAP: Record<string, Instrument> = Object.fromEntries(
  CORE_INSTRUMENTS.map((inst) => [inst.id, inst]),
);

export interface InstrumentsResponse {
  instruments: Instrument[];
  mode: DataSourceMode;
  fetchedAt: number;
}

export interface CandlesResponse {
  instrument: string;
  timeframe: Timeframe;
  candles: Candle[];
  mode: DataSourceMode;
}

export interface HealthResponse {
  status: 'ok';
  mode: DataSourceMode;
  oandaConfigured: boolean;
  timestamp: number;
}

export interface ApiErrorResponse {
  error: string;
  code: string;
  details?: unknown;
}