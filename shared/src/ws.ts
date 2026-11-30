import type { Candle, DataSourceMode, Timeframe } from './market.js';

export interface PriceTick {
  instrument: string;
  bid: number;
  ask: number;
  mid: number;
  /** UTC epoch seconds */
  time: number;
  mode: DataSourceMode;
}

export type WsClientMessage =
  | { type: 'subscribe_ticks'; instruments: string[] }
  | { type: 'subscribe_candle'; instrument: string; timeframe: Timeframe }
  | { type: 'unsubscribe_candle'; instrument: string; timeframe: Timeframe }
  | { type: 'ping' };

export type WsServerMessage =
  | {
      type: 'status';
      mode: DataSourceMode;
      oandaStreamConnected: boolean;
      serverTime: number;
    }
  | {
      type: 'tick';
      tick: PriceTick;
    }
  | {
      type: 'candle_update';
      instrument: string;
      timeframe: Timeframe;
      candle: Candle;
      provisional: true;
    }
  | {
      type: 'candle_reconciled';
      instrument: string;
      timeframe: Timeframe;
      candle: Candle;
      provisional: false;
    }
  | {
      type: 'error';
      message: string;
    }
  | {
      type: 'pong';
    };