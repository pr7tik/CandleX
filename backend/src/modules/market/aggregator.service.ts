import { EventEmitter } from 'node:events';
import { TIMEFRAME_MAP, type Candle, type PriceTick, type Timeframe } from '@charting/shared';
import { oandaConfigured } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { candlesService } from './candles.service.js';

interface ActiveBarState {
  instrument: string;
  timeframe: Timeframe;
  candle: Candle;
  reconcileTimer?: NodeJS.Timeout;
}

export function alignTimestampToBucket(epochSeconds: number, timeframe: Timeframe): number {
  const seconds = TIMEFRAME_MAP[timeframe].seconds;

  if (timeframe === '1M') {
    const d = new Date(epochSeconds * 1000);
    return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000);
  }

  if (timeframe === '1W') {
    // Align to Monday 00:00 UTC
    const d = new Date(epochSeconds * 1000);
    const day = d.getUTCDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMonday);
    return Math.floor(monday / 1000);
  }

  return Math.floor(epochSeconds / seconds) * seconds;
}

export class CandleAggregator extends EventEmitter {
  private readonly bars = new Map<string, ActiveBarState>();
  private readonly activeStreams = new Map<string, { instrument: string; timeframe: Timeframe }>();

  public registerStream(instrument: string, timeframe: Timeframe): void {
    const key = `${instrument}:${timeframe}`;
    if (!this.activeStreams.has(key)) {
      this.activeStreams.set(key, { instrument, timeframe });
    }
  }

  public unregisterStream(instrument: string, timeframe: Timeframe): void {
    const key = `${instrument}:${timeframe}`;
    this.activeStreams.delete(key);
    const existing = this.bars.get(key);
    if (existing?.reconcileTimer) {
      clearTimeout(existing.reconcileTimer);
    }
    this.bars.delete(key);
  }

  public processTick(tick: PriceTick): void {
    for (const [key, stream] of this.activeStreams.entries()) {
      if (stream.instrument !== tick.instrument) continue;

      const bucketTime = alignTimestampToBucket(tick.time, stream.timeframe);
      const current = this.bars.get(key);

      if (!current) {
        const initial: Candle = {
          time: bucketTime,
          open: tick.mid,
          high: tick.mid,
          low: tick.mid,
          close: tick.mid,
          volume: 1,
          complete: false,
        };
        this.bars.set(key, {
          instrument: stream.instrument,
          timeframe: stream.timeframe,
          candle: initial,
        });
        this.emit('candle_update', {
          instrument: stream.instrument,
          timeframe: stream.timeframe,
          candle: initial,
        });
        continue;
      }

      if (bucketTime < current.candle.time) {
        // Ignore out-of-order delayed ticks from an older bucket
        continue;
      }

      if (bucketTime === current.candle.time) {
        current.candle = {
          ...current.candle,
          high: Math.max(current.candle.high, tick.mid),
          low: Math.min(current.candle.low, tick.mid),
          close: tick.mid,
          volume: current.candle.volume + 1,
        };
        this.emit('candle_update', {
          instrument: stream.instrument,
          timeframe: stream.timeframe,
          candle: current.candle,
        });
        continue;
      }

      // Timeframe boundary rolled over -> schedule authoritative REST reconciliation
      const closedTime = current.candle.time;
      const nextCandle: Candle = {
        time: bucketTime,
        open: tick.mid,
        high: tick.mid,
        low: tick.mid,
        close: tick.mid,
        volume: 1,
        complete: false,
      };
      current.candle = nextCandle;

      this.emit('candle_update', {
        instrument: stream.instrument,
        timeframe: stream.timeframe,
        candle: nextCandle,
      });

      this.scheduleReconciliation(stream.instrument, stream.timeframe, closedTime);
    }
  }

  private scheduleReconciliation(
    instrument: string,
    timeframe: Timeframe,
    closedBucketTime: number,
  ): void {
    if (!oandaConfigured) return;

    const key = `${instrument}:${timeframe}`;
    const state = this.bars.get(key);
    if (state?.reconcileTimer) {
      clearTimeout(state.reconcileTimer);
    }

    const timer = setTimeout(async () => {
      try {
        // Bypass short cache by requesting fresh latest 4 bars
        const latest = await candlesService.getHistoricalCandles(
          instrument,
          timeframe,
          4,
          undefined,
          true,
        );
        const authoritative = latest.find(
          (c) => c.time === closedBucketTime && c.complete,
        );
        if (authoritative) {
          this.emit('candle_reconciled', {
            instrument,
            timeframe,
            candle: authoritative,
          });
        }
      } catch (err) {
        logger.warn({ err, instrument, timeframe }, 'Candle reconciliation failed');
      }
    }, 1500);

    if (state) {
      state.reconcileTimer = timer;
    }
  }
}

export const candleAggregator = new CandleAggregator();