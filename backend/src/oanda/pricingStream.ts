import type { OandaStreamStatus, PriceQuote } from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { OandaPricingItemRaw } from './oandaClient.js';

export interface StreamTickEvent {
  quote: PriceQuote;
  tickUnixSec: number;
}

interface OandaStreamPriceMessage extends OandaPricingItemRaw {
  type: 'PRICE';
}

interface OandaStreamHeartbeatMessage {
  type: 'HEARTBEAT';
  time: string;
}

type OandaStreamMessage = OandaStreamPriceMessage | OandaStreamHeartbeatMessage;

const HEARTBEAT_TIMEOUT_MS = 18_000;
const HEARTBEAT_CHECK_INTERVAL_MS = 5_000;
const SUBSCRIBE_DEBOUNCE_MS = 250;
const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

export function parseStreamTimestamp(rawTime: string): { unixSec: number; iso: string } {
  const numeric = Number(rawTime);
  if (Number.isFinite(numeric) && numeric > 0) {
    return {
      unixSec: Math.floor(numeric),
      iso: new Date(numeric * 1000).toISOString(),
    };
  }
  const ms = Date.parse(rawTime);
  if (Number.isFinite(ms)) {
    return {
      unixSec: Math.floor(ms / 1000),
      iso: new Date(ms).toISOString(),
    };
  }
  const nowMs = Date.now();
  return {
    unixSec: Math.floor(nowMs / 1000),
    iso: new Date(nowMs).toISOString(),
  };
}

export function parseOandaPriceSnapshot(parsed: OandaPricingItemRaw): StreamTickEvent | null {
  if (!parsed.instrument) {
    return null;
  }

  const bidRaw = parsed.bids?.[0]?.price ?? parsed.closeoutBid;
  const askRaw = parsed.asks?.[0]?.price ?? parsed.closeoutAsk;
  const bid = Number(bidRaw);
  const ask = Number(askRaw);

  if (!Number.isFinite(bid) || !Number.isFinite(ask)) {
    return null;
  }

  const mid = (bid + ask) / 2;
  const spread = Math.max(0, ask - bid);
  const { unixSec, iso } = parseStreamTimestamp(parsed.time);
  const tradeable =
    typeof parsed.tradeable === 'boolean'
      ? parsed.tradeable
      : parsed.status === 'non-tradeable'
        ? false
        : parsed.status === 'tradeable'
          ? true
          : undefined;

  return {
    quote: {
      instrument: parsed.instrument,
      bid,
      ask,
      mid,
      spread,
      time: iso,
      ...(tradeable !== undefined ? { tradeable } : {}),
    },
    tickUnixSec: unixSec,
  };
}

export function parseOandaStreamLine(line: string): StreamTickEvent | 'heartbeat' | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  let parsed: OandaStreamMessage;
  try {
    parsed = JSON.parse(trimmed) as OandaStreamMessage;
  } catch {
    return null;
  }

  if (parsed.type === 'HEARTBEAT') {
    return 'heartbeat';
  }

  if (parsed.type !== 'PRICE') {
    return null;
  }

  return parseOandaPriceSnapshot(parsed);
}

export class OandaPricingStreamManager {
  private subscribedInstruments: string[] = [];
  private abortController: AbortController | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private watchdogTimer: NodeJS.Timeout | null = null;

  private reconnectAttempt = 0;
  private lastActivityMs = 0;
  private disposed = false;
  private status: OandaStreamStatus = env.oandaConfigured ? 'disconnected' : 'unconfigured';

  constructor(
    private readonly onTick: (event: StreamTickEvent) => void,
    private readonly onStatusChange: (status: OandaStreamStatus, message?: string) => void,
  ) {}

  private get streamBaseUrl(): string {
    return env.OANDA_ENV === 'live'
      ? 'https://stream-fxtrade.oanda.com'
      : 'https://stream-fxpractice.oanda.com';
  }

  getStatus(): OandaStreamStatus {
    return this.status;
  }

  private setStatus(status: OandaStreamStatus, message?: string): void {
    if (this.status === status && !message) return;
    this.status = status;
    this.onStatusChange(status, message);
  }

  setInstruments(instruments: string[]): void {
    if (this.disposed) return;
    const normalized = Array.from(new Set(instruments)).sort();
    const unchanged =
      normalized.length === this.subscribedInstruments.length &&
      normalized.every((val, idx) => val === this.subscribedInstruments[idx]);

    if (unchanged) return;
    this.subscribedInstruments = normalized;

    if (!env.oandaConfigured) {
      this.setStatus('unconfigured', 'OANDA API credentials not configured');
      return;
    }

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this.restartConnection();
    }, SUBSCRIBE_DEBOUNCE_MS);
    this.debounceTimer.unref();
  }

  private restartConnection(): void {
    this.clearReconnectTimer();
    this.abortCurrentStream();

    if (this.disposed) return;

    if (!env.oandaConfigured) {
      this.setStatus('unconfigured', 'OANDA API credentials not configured');
      return;
    }

    if (this.subscribedInstruments.length === 0) {
      this.stopWatchdog();
      this.setStatus('disconnected');
      return;
    }

    this.reconnectAttempt = 0;
    void this.connectLoop();
  }

  private async connectLoop(): Promise<void> {
    if (this.disposed || !env.oandaConfigured || this.subscribedInstruments.length === 0) {
      return;
    }

    const controller = new AbortController();
    this.abortController = controller;
    this.setStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    const instrumentsParam = this.subscribedInstruments.join(',');
    const url = `${this.streamBaseUrl}/v3/accounts/${encodeURIComponent(
      env.OANDA_ACCOUNT_ID,
    )}/pricing/stream?instruments=${encodeURIComponent(instrumentsParam)}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.OANDA_API_TOKEN}`,
          'Accept-Datetime-Format': 'UNIX',
        },
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let errorMsg = `OANDA stream HTTP ${response.status}`;
        try {
          const body = (await response.json()) as { errorMessage?: string };
          if (body.errorMessage) errorMsg = body.errorMessage;
        } catch {
          // Ignore non-JSON body
        }
        throw new Error(errorMsg);
      }

      this.lastActivityMs = Date.now();
      this.reconnectAttempt = 0;
      this.startWatchdog();
      this.setStatus('connected');

      logger.info('Connected to OANDA pricing stream', {
        oandaEnv: env.OANDA_ENV,
        instruments: this.subscribedInstruments,
      });

      await this.consumeStream(response.body, controller.signal);

      // Stream ended gracefully without abort -> reconnect
      if (!controller.signal.aborted && !this.disposed) {
        this.scheduleReconnect('OANDA pricing stream ended');
      }
    } catch (err) {
      if (controller.signal.aborted || this.disposed) {
        return;
      }
      const message = err instanceof Error ? err.message : 'OANDA stream error';
      logger.warn('OANDA pricing stream disconnected', {
        message,
        attempt: this.reconnectAttempt,
      });
      this.scheduleReconnect(message);
    }
  }

  private async consumeStream(
    body: ReadableStream<Uint8Array>,
    signal: AbortSignal,
  ): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (!signal.aborted && !this.disposed) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf('\n');
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx);
          buffer = buffer.slice(newlineIdx + 1);
          this.handleLine(line);
          newlineIdx = buffer.indexOf('\n');
        }
      }
    } finally {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancel failures
      }
    }
  }

  private handleLine(line: string): void {
    const parsed = parseOandaStreamLine(line);
    if (!parsed) return;

    this.lastActivityMs = Date.now();
    if (parsed === 'heartbeat') {
      return;
    }

    this.onTick(parsed);
  }

  private startWatchdog(): void {
    this.stopWatchdog();
    this.watchdogTimer = setInterval(() => {
      if (this.disposed || !this.abortController) return;
      if (Date.now() - this.lastActivityMs > HEARTBEAT_TIMEOUT_MS) {
        logger.warn('OANDA pricing stream heartbeat timeout; reconnecting');
        this.abortCurrentStream();
        this.scheduleReconnect('Heartbeat timeout');
      }
    }, HEARTBEAT_CHECK_INTERVAL_MS);
    this.watchdogTimer.unref();
  }

  private stopWatchdog(): void {
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private scheduleReconnect(reason: string): void {
    this.stopWatchdog();
    this.clearReconnectTimer();
    if (this.disposed || this.subscribedInstruments.length === 0) return;

    const expDelay = Math.min(BASE_BACKOFF_MS * 2 ** this.reconnectAttempt, MAX_BACKOFF_MS);
    const jitter = Math.floor(Math.random() * 400);
    const delayMs = expDelay + jitter;
    this.reconnectAttempt += 1;

    this.setStatus('reconnecting', reason);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connectLoop();
    }, delayMs);
    this.reconnectTimer.unref();
  }

  private abortCurrentStream(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stopWatchdog();
    this.clearReconnectTimer();
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.abortCurrentStream();
  }
}
