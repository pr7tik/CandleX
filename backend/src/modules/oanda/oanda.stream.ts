import { EventEmitter } from 'node:events';
import { CORE_INSTRUMENT_MAP, type PriceTick } from '@charting/shared';
import { dataSourceMode, env, oandaConfigured } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { oandaClient, parseOandaErrorBody, redactOandaSecrets } from './oanda.client.js';

interface OandaPriceMessage {
  type: 'PRICE' | 'HEARTBEAT';
  instrument?: string;
  time?: string;
  bids?: Array<{ price: string; liquidity: number }>;
  asks?: Array<{ price: string; liquidity: number }>;
  closeoutBid?: string;
  closeoutAsk?: string;
}

const HEARTBEAT_TIMEOUT_MS = 18_000;
const DEBOUNCE_RESUBSCRIBE_MS = 300;

export class OandaPricingStream extends EventEmitter {
  private subscribedInstruments = new Set<string>();
  private abortController: AbortController | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private mockTimer: NodeJS.Timeout | null = null;
  private mockPrices = new Map<string, number>();
  private reconnectAttempt = 0;
  private connected = false;
  private stopped = false;

  public isConnected(): boolean {
    return this.connected;
  }

  public setInstruments(instruments: Iterable<string>): void {
    const next = new Set<string>();
    for (const inst of instruments) {
      if (inst) next.add(inst);
    }

    if (this.setsEqual(this.subscribedInstruments, next)) {
      return;
    }

    this.subscribedInstruments = next;

    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.restartStream();
    }, DEBOUNCE_RESUBSCRIBE_MS);
  }

  public stop(): void {
    this.stopped = true;
    this.clearTimers();
    this.abortController?.abort();
    this.abortController = null;
    this.setConnected(false);
  }

  private restartStream(): void {
    if (this.stopped) return;

    this.clearTimers();
    this.abortController?.abort();
    this.abortController = null;

    if (this.subscribedInstruments.size === 0) {
      this.setConnected(false);
      return;
    }

    if (!oandaConfigured) {
      this.startMockStream();
      return;
    }

    void this.connectOandaStream();
  }

  private async connectOandaStream(): Promise<void> {
    if (this.stopped || this.subscribedInstruments.size === 0) return;

    const controller = new AbortController();
    this.abortController = controller;

    const instrumentsParam = Array.from(this.subscribedInstruments).join(',');
    const url = `${env.oandaStreamBaseUrl}/v3/accounts/${encodeURIComponent(
      env.oandaAccountId,
    )}/pricing/stream?instruments=${encodeURIComponent(instrumentsParam)}`;

    logger.info({ instruments: instrumentsParam }, 'Connecting OANDA pricing stream');

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.oandaApiToken}`,
          'Accept-Datetime-Format': 'UNIX',
        },
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const text = await response.text().catch(() => '');
        const parsedError = parseOandaErrorBody(text);
        const isAuthError = response.status === 401 || response.status === 403;
        const diagnostic = isAuthError
          ? await oandaClient.diagnoseConnection()
          : undefined;

        logger.error(
          {
            status: response.status,
            oandaEnv: env.oandaEnv,
            streamBaseUrl: env.oandaStreamBaseUrl,
            oandaErrorMessage: parsedError.errorMessage,
            oandaErrorCode: parsedError.errorCode,
            responseBody: parsedError.rawBody,
            diagnosticStatus: diagnostic?.status,
            diagnosticMessage: diagnostic?.message,
          },
          'OANDA pricing stream connection rejected',
        );

        throw new Error(
          `OANDA stream HTTP ${response.status}${
            parsedError.errorMessage ? `: ${parsedError.errorMessage}` : ''
          }`,
        );
      }

      this.reconnectAttempt = 0;
      this.setConnected(true);
      this.resetHeartbeatWatchdog();

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!controller.signal.aborted && !this.stopped) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf('\n');

        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          if (line.length > 0) {
            this.handleStreamLine(line);
          }
          newlineIdx = buffer.indexOf('\n');
        }
      }

      if (!controller.signal.aborted && !this.stopped) {
        throw new Error('OANDA pricing stream ended unexpectedly');
      }
    } catch (err) {
      if (controller.signal.aborted || this.stopped) return;
      const safeMessage = redactOandaSecrets(
        err instanceof Error ? err.message : 'Unknown stream error',
      );
      logger.warn({ errMessage: safeMessage }, 'OANDA pricing stream disconnected');
      this.setConnected(false);
      this.scheduleReconnect();
    }
  }

  private handleStreamLine(line: string): void {
    this.resetHeartbeatWatchdog();

    let msg: OandaPriceMessage;
    try {
      msg = JSON.parse(line) as OandaPriceMessage;
    } catch {
      return;
    }

    if (msg.type === 'HEARTBEAT') {
      return;
    }

    if (msg.type !== 'PRICE' || !msg.instrument || !msg.time) {
      return;
    }

    const bidStr = msg.bids?.[0]?.price ?? msg.closeoutBid;
    const askStr = msg.asks?.[0]?.price ?? msg.closeoutAsk;
    if (!bidStr || !askStr) return;

    const bid = Number(bidStr);
    const ask = Number(askStr);
    if (!Number.isFinite(bid) || !Number.isFinite(ask)) return;

    const mid = (bid + ask) / 2;
    const parsedTime = Number(msg.time);
    const time = Number.isFinite(parsedTime)
      ? Math.floor(parsedTime)
      : Math.floor(Date.parse(msg.time) / 1000);

    const tick: PriceTick = {
      instrument: msg.instrument,
      bid,
      ask,
      mid,
      time,
      mode: dataSourceMode,
    };

    this.emit('tick', tick);
  }

  private resetHeartbeatWatchdog(): void {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    this.heartbeatTimer = setTimeout(() => {
      logger.warn('OANDA stream heartbeat timeout — reconnecting');
      this.setConnected(false);
      this.abortController?.abort();
      this.scheduleReconnect();
    }, HEARTBEAT_TIMEOUT_MS);
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.subscribedInstruments.size === 0) return;

    const delayMs = Math.min(30_000, 1000 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    logger.info({ delayMs, attempt: this.reconnectAttempt }, 'Scheduling OANDA stream reconnect');

    this.reconnectTimer = setTimeout(() => {
      void this.connectOandaStream();
    }, delayMs);
  }

  private startMockStream(): void {
    this.setConnected(true);
    this.mockTimer = setInterval(() => {
      const nowSec = Math.floor(Date.now() / 1000);
      for (const id of this.subscribedInstruments) {
        const meta = CORE_INSTRUMENT_MAP[id];
        const precision = meta?.displayPrecision ?? 5;
        const minMove = meta?.minMove ?? 0.00001;
        const base =
          this.mockPrices.get(id) ??
          (id === 'XAU_USD'
            ? 2685.5
            : id === 'BTC_USD'
              ? 92450
              : id === 'USD_JPY'
                ? 151.45
                : 1.0842);

        const step = minMove * (Math.random() - 0.5) * 14;
        const mid = Number((base + step).toFixed(precision));
        const spread = minMove * 2;
        this.mockPrices.set(id, mid);

        const tick: PriceTick = {
          instrument: id,
          bid: Number((mid - spread / 2).toFixed(precision)),
          ask: Number((mid + spread / 2).toFixed(precision)),
          mid,
          time: nowSec,
          mode: 'mock-dev',
        };
        this.emit('tick', tick);
      }
    }, 1000);
  }

  private setConnected(next: boolean): void {
    if (this.connected === next) return;
    this.connected = next;
    this.emit('status', next);
  }

  private clearTimers(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (this.mockTimer) clearInterval(this.mockTimer);
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.mockTimer = null;
  }

  private setsEqual(a: Set<string>, b: Set<string>): boolean {
    if (a.size !== b.size) return false;
    for (const v of a) {
      if (!b.has(v)) return false;
    }
    return true;
  }
}

export const oandaStream = new OandaPricingStream();