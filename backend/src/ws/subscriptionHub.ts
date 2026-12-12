import {
  normalizeInstrumentId,
  type Candle,
  type OandaStreamStatus,
  type PriceQuote,
  type ServerWsMessage,
  type Timeframe,
} from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { CandleAggregator } from '../oanda/candleAggregator.js';
import { getHistoricalCandles } from '../oanda/historicalService.js';
import { getAvailableInstruments } from '../oanda/instrumentService.js';
import { oandaClient } from '../oanda/oandaClient.js';
import { OandaPricingStreamManager, parseOandaPriceSnapshot } from '../oanda/pricingStream.js';
import { CandleReconciler } from '../oanda/reconciler.js';

export interface HubClientHandle {
  id: string;
  send: (message: ServerWsMessage) => void;
}

interface ClientSubscriptionState {
  handle: HubClientHandle;
  chartSub: { instrument: string; timeframe: Timeframe } | null;
  quoteInstruments: Set<string>;
}

export class MarketSubscriptionHub {
  private readonly clients = new Map<string, ClientSubscriptionState>();
  private readonly latestQuotes = new Map<string, PriceQuote>();
  readonly aggregator: CandleAggregator;
  readonly reconciler: CandleReconciler;
  readonly streamManager: OandaPricingStreamManager;

  constructor() {
    this.aggregator = new CandleAggregator({
      onCandleUpdate: ({ instrument, timeframe, candle }) => {
        this.broadcastChartMessage(instrument, timeframe, {
          type: 'candle_update',
          instrument,
          timeframe,
          candle,
        });
      },
      onBarClosed: ({ instrument, timeframe }) => {
        this.reconciler.scheduleReconciliation(instrument, timeframe);
      },
    });

    this.reconciler = new CandleReconciler(
      (instrument, timeframe, candles) => {
        this.aggregator.applyReconciledCandles(instrument, timeframe, candles);
        this.broadcastChartMessage(instrument, timeframe, {
          type: 'candle_reconcile',
          instrument,
          timeframe,
          candles,
        });
      },
      () => this.aggregator.getActiveSeriesList(),
    );

    this.streamManager = new OandaPricingStreamManager(
      ({ quote, tickUnixSec }) => {
        this.latestQuotes.set(quote.instrument, quote);
        this.broadcastQuoteTick(quote);
        if (quote.tradeable !== false) {
          this.aggregator.applyTick(quote, tickUnixSec);
        }
      },
      (status, message) => {
        this.broadcastAll({
          type: 'stream_status',
          status,
          oandaEnv: env.OANDA_ENV,
          ...(message ? { message } : {}),
        });
      },
    );

    this.reconciler.startPeriodicSweep();
  }

  registerClient(handle: HubClientHandle): void {
    this.clients.set(handle.id, {
      handle,
      chartSub: null,
      quoteInstruments: new Set<string>(),
    });

    const status: OandaStreamStatus = env.oandaConfigured
      ? this.streamManager.getStatus()
      : 'unconfigured';

    handle.send({
      type: 'stream_status',
      status,
      oandaEnv: env.OANDA_ENV,
      ...(status === 'unconfigured'
        ? { message: 'OANDA credentials not set in .env (historical dev mock mode)' }
        : {}),
    });
  }

  unregisterClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    if (client.chartSub) {
      this.aggregator.deactivateSeries(client.chartSub.instrument, client.chartSub.timeframe);
    }

    this.clients.delete(clientId);
    this.syncStreamInstruments();
  }

  async subscribeChart(
    clientId: string,
    rawInstrument: string,
    timeframe: Timeframe,
  ): Promise<void> {
    const client = this.clients.get(clientId);
    if (!client) return;

    const instrument = normalizeInstrumentId(rawInstrument);

    try {
      const catalog = await getAvailableInstruments();
      if (!catalog.instruments.some((inst) => inst.id === instrument)) {
        client.handle.send({
          type: 'error',
          message: `Instrument "${instrument}" is not available on this account`,
        });
        return;
      }
    } catch (err) {
      client.handle.send({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to verify instrument catalog',
      });
      return;
    }

    // Check client still exists after async catalog lookup
    if (!this.clients.has(clientId)) return;

    if (
      client.chartSub &&
      client.chartSub.instrument === instrument &&
      client.chartSub.timeframe === timeframe
    ) {
      return;
    }

    if (client.chartSub) {
      this.aggregator.deactivateSeries(client.chartSub.instrument, client.chartSub.timeframe);
    }

    const nextSub = { instrument, timeframe };
    client.chartSub = nextSub;

    // Fetch latest historical bar before activating so no unseeded live tick creates a misaligned bar
    let latestCandle: Candle | null = null;
    if (env.oandaConfigured) {
      try {
        const hist = await getHistoricalCandles({ instrument, timeframe, count: 2 });
        latestCandle =
          hist.candles.length > 0 ? hist.candles[hist.candles.length - 1] : null;
      } catch (err) {
        logger.warn('Failed to seed aggregator from history', {
          instrument,
          timeframe,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    // Check client and subscription still match after async history lookup
    const currentClient = this.clients.get(clientId);
    if (!currentClient || currentClient.chartSub !== nextSub) return;

    this.aggregator.activateSeries(instrument, timeframe);
    this.aggregator.seedFromHistory(instrument, timeframe, latestCandle);

    this.syncStreamInstruments();

    let cachedQuote = this.latestQuotes.get(instrument);
    if (!cachedQuote && env.oandaConfigured) {
      try {
        const pricing = await oandaClient.getAccountPricing([instrument]);
        const item = pricing.prices?.[0];
        if (item) {
          const parsed = parseOandaPriceSnapshot(item);
          if (parsed) {
            this.latestQuotes.set(instrument, parsed.quote);
            cachedQuote = parsed.quote;
          }
        }
      } catch (err) {
        logger.debug('Failed to fetch initial pricing snapshot for chart', {
          instrument,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    const latestClient = this.clients.get(clientId);
    if (cachedQuote && latestClient && latestClient.chartSub === nextSub) {
      latestClient.handle.send({ type: 'tick', quote: cachedQuote });
    }
  }

  unsubscribeChart(clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client || !client.chartSub) return;

    this.aggregator.deactivateSeries(client.chartSub.instrument, client.chartSub.timeframe);
    client.chartSub = null;
    this.syncStreamInstruments();
  }

  subscribeQuotes(clientId: string, instruments: string[]): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    client.quoteInstruments = new Set(
      instruments.slice(0, 50).map((item) => normalizeInstrumentId(item)),
    );
    this.syncStreamInstruments();

    for (const inst of client.quoteInstruments) {
      const quote = this.latestQuotes.get(inst);
      if (quote) {
        client.handle.send({ type: 'tick', quote });
      }
    }
  }

  private syncStreamInstruments(): void {
    const union = new Set<string>();
    for (const client of this.clients.values()) {
      if (client.chartSub) {
        union.add(client.chartSub.instrument);
      }
      for (const inst of client.quoteInstruments) {
        union.add(inst);
      }
    }
    this.streamManager.setInstruments(Array.from(union));
  }

  private broadcastAll(message: ServerWsMessage): void {
    for (const client of this.clients.values()) {
      client.handle.send(message);
    }
  }

  private broadcastQuoteTick(quote: PriceQuote): void {
    const message: ServerWsMessage = { type: 'tick', quote };
    for (const client of this.clients.values()) {
      if (
        client.chartSub?.instrument === quote.instrument ||
        client.quoteInstruments.has(quote.instrument)
      ) {
        client.handle.send(message);
      }
    }
  }

  private broadcastChartMessage(
    instrument: string,
    timeframe: Timeframe,
    message: ServerWsMessage,
  ): void {
    for (const client of this.clients.values()) {
      if (
        client.chartSub?.instrument === instrument &&
        client.chartSub?.timeframe === timeframe
      ) {
        client.handle.send(message);
      }
    }
  }

  getLatestQuote(instrument: string): PriceQuote | undefined {
    return this.latestQuotes.get(normalizeInstrumentId(instrument));
  }

  dispose(): void {
    this.streamManager.dispose();
    this.reconciler.dispose();
    this.clients.clear();
  }
}
