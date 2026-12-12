export type Timeframe = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1D' | '1W' | '1M';

export type OandaGranularity = 'M1' | 'M5' | 'M15' | 'M30' | 'H1' | 'H4' | 'D' | 'W' | 'M';

export type InstrumentCategory = 'forex' | 'metals' | 'indices' | 'crypto' | 'other';

export type MarketDataSource = 'sample' | 'mock' | 'oanda-practice' | 'oanda-live';

export interface Instrument {
  id: string;
  displayName: string;
  category: InstrumentCategory;
  baseCurrency: string;
  quoteCurrency: string;
  pipLocation: number;
  displayPrecision: number;
  aliases?: string[];
  available?: boolean;
  oandaType?: string;
}

export interface Candle {
  /** Unix timestamp in UTC seconds (matches Lightweight Charts UTCTimestamp) */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** OANDA tick volume (number of price ticks in the bar) */
  volume: number;
  complete: boolean;
}

export interface PriceQuote {
  instrument: string;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  time: string;
  tradeable?: boolean;
}

export interface WatchlistQuote {
  instrument: string;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  bid?: number;
  ask?: number;
  spread?: number;
  time: string;
  tradeable?: boolean;
}

export interface QuotesResponse {
  quotes: WatchlistQuote[];
  source: MarketDataSource;
  fetchedAt: string;
}

export interface InstrumentsResponse {
  instruments: Instrument[];
  source: MarketDataSource;
  oandaEnv: 'practice' | 'live';
  fetchedAt: string;
}

export interface CandlesResponse {
  instrument: string;
  timeframe: Timeframe;
  granularity: OandaGranularity;
  candles: Candle[];
  latestQuote: PriceQuote | null;
  source: MarketDataSource;
  cached: boolean;
  fetchedAt: string;
}
