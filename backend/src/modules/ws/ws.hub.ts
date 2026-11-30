import type { WebSocket } from 'ws';
import type { Candle, PriceTick, Timeframe, WsServerMessage } from '@charting/shared';
import { dataSourceMode } from '../../config/env.js';
import { oandaStream } from '../oanda/oanda.stream.js';
import { candleAggregator } from '../market/aggregator.service.js';

interface ClientSubscriptions {
  ticks: Set<string>;
  candleKey: string | null; // "EUR_USD:1h"
}

export class WsHub {
  private readonly clients = new Map<WebSocket, ClientSubscriptions>();

  constructor() {
    oandaStream.on('tick', (tick: PriceTick) => {
      candleAggregator.processTick(tick);
      this.broadcastTick(tick);
    });

    oandaStream.on('status', (connected: boolean) => {
      this.broadcastAll({
        type: 'status',
        mode: dataSourceMode,
        oandaStreamConnected: connected,
        serverTime: Math.floor(Date.now() / 1000),
      });
    });

    candleAggregator.on(
      'candle_update',
      (payload: { instrument: string; timeframe: Timeframe; candle: Candle }) => {
        this.broadcastCandle(
          `${payload.instrument}:${payload.timeframe}`,
          {
            type: 'candle_update',
            instrument: payload.instrument,
            timeframe: payload.timeframe,
            candle: payload.candle,
            provisional: true,
          },
        );
      },
    );

    candleAggregator.on(
      'candle_reconciled',
      (payload: { instrument: string; timeframe: Timeframe; candle: Candle }) => {
        this.broadcastCandle(
          `${payload.instrument}:${payload.timeframe}`,
          {
            type: 'candle_reconciled',
            instrument: payload.instrument,
            timeframe: payload.timeframe,
            candle: payload.candle,
            provisional: false,
          },
        );
      },
    );
  }

  public registerClient(ws: WebSocket): void {
    this.clients.set(ws, { ticks: new Set(), candleKey: null });
    this.send(ws, {
      type: 'status',
      mode: dataSourceMode,
      oandaStreamConnected: oandaStream.isConnected(),
      serverTime: Math.floor(Date.now() / 1000),
    });
  }

  public unregisterClient(ws: WebSocket): void {
    this.clients.delete(ws);
    this.syncSubscriptions();
  }

  public setTickSubscriptions(ws: WebSocket, instruments: string[]): void {
    const sub = this.clients.get(ws);
    if (!sub) return;
    sub.ticks = new Set(instruments);
    this.syncSubscriptions();
  }

  public subscribeCandle(ws: WebSocket, instrument: string, timeframe: Timeframe): void {
    const sub = this.clients.get(ws);
    if (!sub) return;
    sub.candleKey = `${instrument}:${timeframe}`;
    this.syncSubscriptions();
  }

  public unsubscribeCandle(ws: WebSocket, instrument: string, timeframe: Timeframe): void {
    const sub = this.clients.get(ws);
    if (!sub) return;
    if (sub.candleKey === `${instrument}:${timeframe}`) {
      sub.candleKey = null;
      this.syncSubscriptions();
    }
  }

  public send(ws: WebSocket, message: WsServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private broadcastTick(tick: PriceTick): void {
    const payload = JSON.stringify({ type: 'tick', tick } satisfies WsServerMessage);
    for (const [ws, sub] of this.clients.entries()) {
      const candleInst = sub.candleKey?.split(':')[0];
      if (sub.ticks.has(tick.instrument) || candleInst === tick.instrument) {
        if (ws.readyState === ws.OPEN) {
          ws.send(payload);
        }
      }
    }
  }

  private broadcastCandle(targetKey: string, message: WsServerMessage): void {
    const payload = JSON.stringify(message);
    for (const [ws, sub] of this.clients.entries()) {
      if (sub.candleKey === targetKey && ws.readyState === ws.OPEN) {
        ws.send(payload);
      }
    }
  }

  private broadcastAll(message: WsServerMessage): void {
    const payload = JSON.stringify(message);
    for (const ws of this.clients.keys()) {
      if (ws.readyState === ws.OPEN) {
        ws.send(payload);
      }
    }
  }

  private syncSubscriptions(): void {
    const neededInstruments = new Set<string>();
    const neededCandleKeys = new Set<string>();

    for (const sub of this.clients.values()) {
      for (const inst of sub.ticks) neededInstruments.add(inst);
      if (sub.candleKey) {
        neededCandleKeys.add(sub.candleKey);
        const [inst, tf] = sub.candleKey.split(':') as [string, Timeframe];
        neededInstruments.add(inst);
        candleAggregator.registerStream(inst, tf);
      }
    }

    // Clean up unused aggregator streams
    for (const [ws] of this.clients) {
      void ws;
    }
    oandaStream.setInstruments(neededInstruments);
  }
}

export const wsHub = new WsHub();