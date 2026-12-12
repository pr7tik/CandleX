import {
  getTimeframeConfig,
  type Candle,
  type PriceQuote,
  type Timeframe,
} from '@candlex/shared';

export interface CandleUpdateEvent {
  instrument: string;
  timeframe: Timeframe;
  candle: Candle;
}

export interface BarClosedEvent {
  instrument: string;
  timeframe: Timeframe;
  closedBarTime: number;
}

interface SeriesState {
  instrument: string;
  timeframe: Timeframe;
  refCount: number;
  lastHistoricalTime: number | null;
  currentBar: Candle | null;
}

export function computeBarStartTime(
  unixSec: number,
  timeframe: Timeframe,
  anchorBarTime?: number | null,
): number {
  const tf = getTimeframeConfig(timeframe);

  if (timeframe === '1M') {
    const d = new Date(unixSec * 1000);
    return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000);
  }

  if (
    (timeframe === '1W' || timeframe === '1D' || timeframe === '4h') &&
    anchorBarTime &&
    anchorBarTime > 0
  ) {
    if (unixSec >= anchorBarTime) {
      const barsElapsed = Math.floor((unixSec - anchorBarTime) / tf.seconds);
      return anchorBarTime + barsElapsed * tf.seconds;
    }
  }

  return Math.floor(unixSec / tf.seconds) * tf.seconds;
}

function makeKey(instrument: string, timeframe: Timeframe): string {
  return `${instrument}:${timeframe}`;
}

export class CandleAggregator {
  private readonly seriesStates = new Map<string, SeriesState>();
  private readonly instrumentIndex = new Map<string, Set<string>>();

  private readonly onCandleUpdateCallback?: (event: CandleUpdateEvent) => void;
  private readonly onBarClosedCallback?: (event: BarClosedEvent) => void;

  constructor(callbacks?: {
    onCandleUpdate?: (event: CandleUpdateEvent) => void;
    onBarClosed?: (event: BarClosedEvent) => void;
  }) {
    this.onCandleUpdateCallback = callbacks?.onCandleUpdate;
    this.onBarClosedCallback = callbacks?.onBarClosed;
  }

  activateSeries(instrument: string, timeframe: Timeframe): void {
    const key = makeKey(instrument, timeframe);
    const existing = this.seriesStates.get(key);
    if (existing) {
      existing.refCount += 1;
      return;
    }

    this.seriesStates.set(key, {
      instrument,
      timeframe,
      refCount: 1,
      lastHistoricalTime: null,
      currentBar: null,
    });

    let keys = this.instrumentIndex.get(instrument);
    if (!keys) {
      keys = new Set<string>();
      this.instrumentIndex.set(instrument, keys);
    }
    keys.add(key);
  }

  deactivateSeries(instrument: string, timeframe: Timeframe): void {
    const key = makeKey(instrument, timeframe);
    const existing = this.seriesStates.get(key);
    if (!existing) return;

    existing.refCount -= 1;
    if (existing.refCount <= 0) {
      this.seriesStates.delete(key);
      const keys = this.instrumentIndex.get(instrument);
      if (keys) {
        keys.delete(key);
        if (keys.size === 0) {
          this.instrumentIndex.delete(instrument);
        }
      }
    }
  }

  seedFromHistory(instrument: string, timeframe: Timeframe, latestCandle: Candle | null): void {
    if (!latestCandle) return;
    const key = makeKey(instrument, timeframe);
    const state = this.seriesStates.get(key);
    if (!state) return;

    // Never regress behind a newer bar already aggregated from live ticks
    if (state.currentBar && state.currentBar.time > latestCandle.time) {
      return;
    }

    state.lastHistoricalTime = latestCandle.time;
    if (!latestCandle.complete) {
      if (state.currentBar && state.currentBar.time === latestCandle.time) {
        state.currentBar = {
          time: latestCandle.time,
          open: latestCandle.open,
          high: Math.max(latestCandle.high, state.currentBar.high),
          low: Math.min(latestCandle.low, state.currentBar.low),
          close: state.currentBar.close,
          volume: Math.max(latestCandle.volume, state.currentBar.volume),
          complete: false,
        };
      } else {
        state.currentBar = { ...latestCandle };
      }
    } else if (state.currentBar && state.currentBar.time <= latestCandle.time) {
      state.currentBar = null;
    }
  }

  applyReconciledCandles(
    instrument: string,
    timeframe: Timeframe,
    reconciledCandles: Candle[],
  ): void {
    const key = makeKey(instrument, timeframe);
    const state = this.seriesStates.get(key);
    if (!state || reconciledCandles.length === 0) return;

    const latest = reconciledCandles[reconciledCandles.length - 1];
    state.lastHistoricalTime = Math.max(state.lastHistoricalTime ?? 0, latest.time);

    if (state.currentBar && state.currentBar.time === latest.time) {
      if (latest.complete) {
        state.currentBar = null;
      } else {
        state.currentBar = {
          time: latest.time,
          open: latest.open,
          high: Math.max(latest.high, state.currentBar.high),
          low: Math.min(latest.low, state.currentBar.low),
          close: state.currentBar.close,
          volume: Math.max(latest.volume, state.currentBar.volume),
          complete: false,
        };
      }
    }
  }

  applyTick(quote: PriceQuote, tickUnixSec: number): void {
    const keys = this.instrumentIndex.get(quote.instrument);
    if (!keys || keys.size === 0) return;

    for (const key of keys) {
      const state = this.seriesStates.get(key);
      if (!state) continue;

      const anchorTime = state.currentBar?.time ?? state.lastHistoricalTime;
      const barTime = computeBarStartTime(tickUnixSec, state.timeframe, anchorTime);

      // Prevent duplicate or older ticks overwriting historical bars
      if (state.lastHistoricalTime !== null && barTime < state.lastHistoricalTime) {
        continue;
      }
      if (state.currentBar && barTime < state.currentBar.time) {
        continue;
      }

      if (!state.currentBar || barTime > state.currentBar.time) {
        if (state.currentBar && barTime > state.currentBar.time) {
          const closedBarTime = state.currentBar.time;
          this.onBarClosedCallback?.({
            instrument: state.instrument,
            timeframe: state.timeframe,
            closedBarTime,
          });
        }

        state.currentBar = {
          time: barTime,
          open: quote.mid,
          high: quote.mid,
          low: quote.mid,
          close: quote.mid,
          volume: 1,
          complete: false,
        };
      } else {
        state.currentBar.high = Math.max(state.currentBar.high, quote.mid);
        state.currentBar.low = Math.min(state.currentBar.low, quote.mid);
        state.currentBar.close = quote.mid;
        state.currentBar.volume += 1;
        state.currentBar.complete = false;
      }

      this.onCandleUpdateCallback?.({
        instrument: state.instrument,
        timeframe: state.timeframe,
        candle: { ...state.currentBar },
      });
    }
  }

  getActiveSeriesList(): Array<{ instrument: string; timeframe: Timeframe }> {
    return Array.from(this.seriesStates.values()).map((s) => ({
      instrument: s.instrument,
      timeframe: s.timeframe,
    }));
  }
}
