import { getTimeframeConfig, type Candle, type Timeframe } from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { invalidateHistoricalCache, normalizeOandaCandles } from './historicalService.js';
import { oandaClient } from './oandaClient.js';

export type ReconciledHandler = (
  instrument: string,
  timeframe: Timeframe,
  candles: Candle[],
) => void;

export type ActiveSeriesProvider = () => Array<{ instrument: string; timeframe: Timeframe }>;

const RECONCILE_DELAY_MS = 1500;
const PERIODIC_SWEEP_MS = 45_000;

export class CandleReconciler {
  private readonly pendingTimers = new Map<string, NodeJS.Timeout>();
  private readonly inFlight = new Set<string>();
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly onReconciled: ReconciledHandler,
    private readonly getActiveSeries: ActiveSeriesProvider,
  ) {}

  startPeriodicSweep(): void {
    if (this.sweepTimer) return;
    this.sweepTimer = setInterval(() => {
      if (!env.oandaConfigured) return;
      for (const { instrument, timeframe } of this.getActiveSeries()) {
        void this.reconcileNow(instrument, timeframe);
      }
    }, PERIODIC_SWEEP_MS);
    this.sweepTimer.unref();
  }

  scheduleReconciliation(instrument: string, timeframe: Timeframe, delayMs = RECONCILE_DELAY_MS): void {
    if (!env.oandaConfigured) return;
    const key = `${instrument}:${timeframe}`;
    if (this.pendingTimers.has(key)) return;

    const timer = setTimeout(() => {
      this.pendingTimers.delete(key);
      void this.reconcileNow(instrument, timeframe);
    }, delayMs);
    timer.unref();
    this.pendingTimers.set(key, timer);
  }

  async reconcileNow(instrument: string, timeframe: Timeframe): Promise<void> {
    if (!env.oandaConfigured) return;
    const key = `${instrument}:${timeframe}`;
    if (this.inFlight.has(key)) return;

    this.inFlight.add(key);
    try {
      const tf = getTimeframeConfig(timeframe);
      const raw = await oandaClient.getInstrumentCandles(instrument, {
        granularity: tf.granularity,
        count: 4,
        price: 'MBA',
      });

      const { candles } = normalizeOandaCandles(raw.candles);
      if (candles.length > 0) {
        invalidateHistoricalCache(instrument, tf.granularity);
        this.onReconciled(instrument, timeframe, candles);
      }
    } catch (err) {
      logger.warn('Failed to reconcile closed candles from OANDA', {
        instrument,
        timeframe,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      this.inFlight.delete(key);
    }
  }

  dispose(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    for (const timer of this.pendingTimers.values()) {
      clearTimeout(timer);
    }
    this.pendingTimers.clear();
  }
}
