import type { Timeframe, WsClientMessage, WsServerMessage } from '@charting/shared';

type MessageListener = (msg: WsServerMessage) => void;
export type WsConnectionState = 'connecting' | 'connected' | 'reconnecting';
type StateListener = (state: WsConnectionState) => void;

class MarketWsClient {
  private socket: WebSocket | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private readonly listeners = new Set<MessageListener>();
  private readonly stateListeners = new Set<StateListener>();
  private state: WsConnectionState = 'connecting';

  private tickInstruments: string[] = [];
  private activeCandle: { instrument: string; timeframe: Timeframe } | null = null;

  public connect(): void {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    this.setState(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(wsUrl);
    this.socket = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.setState('connected');
      this.replaySubscriptions();

      this.pingTimer = window.setInterval(() => {
        this.send({ type: 'ping' });
      }, 25_000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WsServerMessage;
        for (const listener of this.listeners) {
          listener(msg);
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      if (this.pingTimer) window.clearInterval(this.pingTimer);
      this.pingTimer = null;
      this.socket = null;
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  public subscribe(listener: MessageListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => this.stateListeners.delete(listener);
  }

  public setTickInstruments(instruments: string[]): void {
    this.tickInstruments = instruments;
    this.send({ type: 'subscribe_ticks', instruments });
  }

  public subscribeCandle(instrument: string, timeframe: Timeframe): void {
    this.activeCandle = { instrument, timeframe };
    this.send({ type: 'subscribe_candle', instrument, timeframe });
  }

  public unsubscribeCandle(instrument: string, timeframe: Timeframe): void {
    if (
      this.activeCandle?.instrument === instrument &&
      this.activeCandle?.timeframe === timeframe
    ) {
      this.activeCandle = null;
    }
    this.send({ type: 'unsubscribe_candle', instrument, timeframe });
  }

  private replaySubscriptions(): void {
    if (this.tickInstruments.length > 0) {
      this.send({ type: 'subscribe_ticks', instruments: this.tickInstruments });
    }
    if (this.activeCandle) {
      this.send({
        type: 'subscribe_candle',
        instrument: this.activeCandle.instrument,
        timeframe: this.activeCandle.timeframe,
      });
    }
  }

  private send(msg: WsClientMessage): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(msg));
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    const delay = Math.min(15_000, 1000 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.setState('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  private setState(next: WsConnectionState): void {
    this.state = next;
    for (const listener of this.stateListeners) {
      listener(next);
    }
  }
}

export const marketWsClient = new MarketWsClient();