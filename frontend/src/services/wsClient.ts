import type {
  ClientWsMessage,
  ServerWsMessage,
  Timeframe,
} from '@candlex/shared';
import { getWsUrl } from '../config/runtimeConfig';

export type WsConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

type MessageListener = (message: ServerWsMessage) => void;
type StateListener = (state: WsConnectionState) => void;

const BASE_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 15_000;
const PING_INTERVAL_MS = 25_000;

class MarketWsClient {
  private socket: WebSocket | null = null;
  private state: WsConnectionState = 'disconnected';
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private releaseTimer: number | null = null;
  private activeConsumers = 0;
  private manualClose = false;

  private desiredChartSub: { instrument: string; timeframe: Timeframe } | null = null;
  private sentChartSubKey: string | null = null;
  private desiredQuotes: string[] = [];

  private readonly messageListeners = new Set<MessageListener>();
  private readonly stateListeners = new Set<StateListener>();

  getConnectionState(): WsConnectionState {
    return this.state;
  }

  private setState(next: WsConnectionState): void {
    if (this.state === next) return;
    this.state = next;
    for (const listener of this.stateListeners) {
      listener(next);
    }
  }

  onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  onStateChange(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  retain(): void {
    this.activeConsumers += 1;
    if (this.releaseTimer !== null) {
      window.clearTimeout(this.releaseTimer);
      this.releaseTimer = null;
    }
    this.connect();
  }

  release(): void {
    this.activeConsumers = Math.max(0, this.activeConsumers - 1);
    if (this.activeConsumers > 0) return;

    if (this.releaseTimer !== null) {
      window.clearTimeout(this.releaseTimer);
    }
    // Defer actual close briefly so React StrictMode double-mount reuses the open socket cleanly
    this.releaseTimer = window.setTimeout(() => {
      this.releaseTimer = null;
      if (this.activeConsumers === 0) {
        this.disconnect();
      }
    }, 100);
  }

  connect(): void {
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.manualClose = false;
    this.clearReconnectTimer();
    this.setState(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    const wsUrl = getWsUrl();
    const ws = new WebSocket(wsUrl);
    this.socket = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.sentChartSubKey = null;
      this.setState('connected');
      this.startPing();
      this.flushSubscriptions();
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ServerWsMessage;
        for (const listener of this.messageListeners) {
          listener(parsed);
        }
      } catch {
        // Ignore malformed server frame
      }
    };

    ws.onclose = () => {
      this.stopPing();
      this.socket = null;
      this.sentChartSubKey = null;
      if (!this.manualClose) {
        this.scheduleReconnect();
      } else {
        this.setState('disconnected');
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  disconnect(): void {
    this.manualClose = true;
    this.clearReconnectTimer();
    this.stopPing();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.sentChartSubKey = null;
    this.setState('disconnected');
  }

  subscribeChart(instrument: string, timeframe: Timeframe): void {
    this.desiredChartSub = { instrument, timeframe };
    const key = `${instrument}:${timeframe}`;
    if (this.socket?.readyState === WebSocket.OPEN && this.sentChartSubKey !== key) {
      this.sentChartSubKey = key;
      this.send({ type: 'subscribe_chart', instrument, timeframe });
    }
  }

  unsubscribeChart(): void {
    this.desiredChartSub = null;
    if (this.socket?.readyState === WebSocket.OPEN && this.sentChartSubKey !== null) {
      this.sentChartSubKey = null;
      this.send({ type: 'unsubscribe_chart' });
    }
  }

  subscribeQuotes(instruments: string[]): void {
    this.desiredQuotes = instruments;
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.send({ type: 'subscribe_quotes', instruments });
    }
  }

  private flushSubscriptions(): void {
    if (this.desiredChartSub) {
      const { instrument, timeframe } = this.desiredChartSub;
      const key = `${instrument}:${timeframe}`;
      this.sentChartSubKey = key;
      this.send({ type: 'subscribe_chart', instrument, timeframe });
    }
    if (this.desiredQuotes.length > 0) {
      this.send({ type: 'subscribe_quotes', instruments: this.desiredQuotes });
    }
  }

  private send(payload: ClientWsMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
    }
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping' });
    }, PING_INTERVAL_MS);
  }

  private stopPing(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    const exp = Math.min(BASE_RECONNECT_MS * 2 ** this.reconnectAttempt, MAX_RECONNECT_MS);
    const jitter = Math.floor(Math.random() * 400);
    this.reconnectAttempt += 1;
    this.setState('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, exp + jitter);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

export const wsClient = new MarketWsClient();
