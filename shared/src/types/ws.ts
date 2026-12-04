import type { Candle, PriceQuote, Timeframe } from './market.js';

export type OandaStreamStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'unconfigured';

export type ClientWsMessage =
  | {
      type: 'subscribe_chart';
      instrument: string;
      timeframe: Timeframe;
      lastBarTime?: number;
    }
  | {
      type: 'unsubscribe_chart';
    }
  | {
      type: 'subscribe_quotes';
      instruments: string[];
    }
  | {
      type: 'ping';
    };

export type ServerWsMessage =
  | {
      type: 'stream_status';
      status: OandaStreamStatus;
      oandaEnv: 'practice' | 'live';
      message?: string;
    }
  | {
      type: 'tick';
      quote: PriceQuote;
    }
  | {
      type: 'candle_update';
      instrument: string;
      timeframe: Timeframe;
      candle: Candle;
    }
  | {
      type: 'candle_reconcile';
      instrument: string;
      timeframe: Timeframe;
      candles: Candle[];
    }
  | {
      type: 'error';
      message: string;
    }
  | {
      type: 'pong';
    };
