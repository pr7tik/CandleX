import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Candle } from '@candlex/shared';
import { mergeCandleWindows, useMarketStore } from '../src/stores/useMarketStore';
import {
  getReplayIntervalMs,
  getVisibleCandlesForReplay,
  hasMoreReplayCandles,
  useReplayStore,
} from '../src/stores/useReplayStore';

const REPLAY_CANDLES: Candle[] = [
  { time: 1700000000, open: 1.08, high: 1.081, low: 1.079, close: 1.0805, volume: 100, complete: true },
  { time: 1700003600, open: 1.0805, high: 1.082, low: 1.08, close: 1.0815, volume: 110, complete: true },
  { time: 1700007200, open: 1.0815, high: 1.083, low: 1.081, close: 1.0825, volume: 120, complete: true },
  { time: 1700010800, open: 1.0825, high: 1.084, low: 1.082, close: 1.0835, volume: 130, complete: true },
];

describe('Bar Replay Store & Slicing', () => {
  beforeEach(() => {
    useReplayStore.getState().exitReplay();
    useReplayStore.getState().setSpeed(1);
  });

  it('computes 1x speed as 1 candle every 1000ms (1 second)', () => {
    assert.equal(getReplayIntervalMs(1), 1000);
    assert.equal(getReplayIntervalMs(0.5), 2000);
    assert.equal(getReplayIntervalMs(2), 500);
    assert.equal(getReplayIntervalMs(5), 200);
    assert.equal(getReplayIntervalMs(10), 100);
  });

  it('slices visible candles cleanly up to cutTime and preserves full bars while selecting', () => {
    const sliced = getVisibleCandlesForReplay(REPLAY_CANDLES, true, 1700003600, false);
    assert.equal(sliced.length, 2);
    assert.equal(sliced[sliced.length - 1].time, 1700003600);

    // While user is picking a bar in Select Bar mode, full history remains visible
    const fullWhileSelecting = getVisibleCandlesForReplay(REPLAY_CANDLES, true, 1700003600, true);
    assert.equal(fullWhileSelecting.length, REPLAY_CANDLES.length);
  });

  it('steps forward candle by candle and auto-pauses when reaching the latest bar', () => {
    const store = useReplayStore.getState();
    store.startReplay();
    assert.equal(useReplayStore.getState().active, true);
    assert.equal(useReplayStore.getState().selecting, true);

    store.cutAtTime(1700003600);
    assert.equal(useReplayStore.getState().selecting, false);
    assert.equal(useReplayStore.getState().cutTime, 1700003600);
    assert.equal(hasMoreReplayCandles(REPLAY_CANDLES, 1700003600), true);

    store.setPlaying(true);
    const step1 = store.stepForward(REPLAY_CANDLES);
    assert.equal(step1?.time, 1700007200);
    assert.equal(useReplayStore.getState().isPlaying, true);

    const step2 = store.stepForward(REPLAY_CANDLES);
    assert.equal(step2?.time, 1700010800);
    // Final bar reached -> automatically pauses playback
    assert.equal(useReplayStore.getState().isPlaying, false);
    assert.equal(hasMoreReplayCandles(REPLAY_CANDLES, 1700010800), false);
  });

  it('cancels select mode cleanly before vs after cutting a bar', () => {
    const store = useReplayStore.getState();
    store.startReplay();
    store.cancelSelectMode();
    assert.equal(useReplayStore.getState().active, false);

    store.startReplay();
    store.cutAtTime(1700003600);
    store.enterSelectMode();
    assert.equal(useReplayStore.getState().selecting, true);
    store.cancelSelectMode();
    assert.equal(useReplayStore.getState().active, true);
    assert.equal(useReplayStore.getState().selecting, false);
    assert.equal(useReplayStore.getState().cutTime, 1700003600);
  });
});

describe('Multi-Timeframe Replay Historical Window Loading', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    useReplayStore.getState().exitReplay();
    useMarketStore.setState({
      candles: [],
      activeSeriesKey: null,
      candlesWindowMode: 'live',
      replayFutureLoading: false,
      candlesLoading: false,
      candlesError: null,
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('merges before/after candle windows without duplicates in ascending order', () => {
    const before = REPLAY_CANDLES.slice(0, 3);
    const after = REPLAY_CANDLES.slice(2);
    const merged = mergeCandleWindows(before, after);
    assert.equal(merged.length, 4);
    assert.deepEqual(
      merged.map((c) => c.time),
      REPLAY_CANDLES.map((c) => c.time),
    );
  });

  it('fetches anchored before+after 5m window when switching from a distant 1D replay cutTime', async () => {
    const cutTime = Math.floor(Date.now() / 1000) - 35 * 86400; // 35 days ago (outside latest 500 5m bars)
    const requestedUrls: string[] = [];

    globalThis.fetch = (async (input: string | URL | Request) => {
      const urlStr = String(input);
      requestedUrls.push(urlStr);
      const parsed = new URL(urlStr, 'http://localhost');
      const toParam = parsed.searchParams.get('to');
      const fromParam = parsed.searchParams.get('from');

      if (toParam) {
        const toVal = Number(toParam);
        const beforeCandles: Candle[] = Array.from({ length: 350 }, (_, idx) => {
          const time = toVal - (350 - idx) * 300;
          return {
            time,
            open: 4000,
            high: 4005,
            low: 3995,
            close: 4002,
            volume: 100,
            complete: true,
          };
        });
        return new Response(
          JSON.stringify({
            instrument: 'XAU_USD',
            timeframe: '5m',
            granularity: 'M5',
            candles: beforeCandles,
            latestQuote: null,
            source: 'oanda-practice',
            cached: false,
            fetchedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (fromParam) {
        const fromVal = Number(fromParam);
        const afterCandles: Candle[] = Array.from({ length: 1000 }, (_, idx) => {
          const time = fromVal + idx * 300;
          return {
            time,
            open: 4002,
            high: 4008,
            low: 3999,
            close: 4006,
            volume: 120,
            complete: true,
          };
        });
        return new Response(
          JSON.stringify({
            instrument: 'XAU_USD',
            timeframe: '5m',
            granularity: 'M5',
            candles: afterCandles,
            latestQuote: null,
            source: 'oanda-practice',
            cached: false,
            fetchedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      throw new Error(`Unexpected unanchored request: ${urlStr}`);
    }) as typeof fetch;

    useReplayStore.getState().cutAtTime(cutTime);
    await useMarketStore.getState().loadHistoricalCandles('XAU_USD', '5m');

    const market = useMarketStore.getState();
    assert.equal(market.candlesWindowMode, 'replay-window');
    assert.ok(market.candles.length >= 1349);

    const visible = getVisibleCandlesForReplay(market.candles, true, cutTime, false);
    assert.equal(visible.length, 350);
    assert.equal(visible[visible.length - 1].time, cutTime);
    assert.equal(hasMoreReplayCandles(market.candles, cutTime), true);

    // Live WebSocket candles from today must not corrupt the historical replay window
    const beforeCount = market.candles.length;
    market.applyLiveCandle('XAU_USD', '5m', {
      time: Math.floor(Date.now() / 1000),
      open: 3780,
      high: 3785,
      low: 3775,
      close: 3782,
      volume: 50,
      complete: false,
    });
    assert.equal(useMarketStore.getState().candles.length, beforeCount);
    assert.equal(requestedUrls.some((u) => u.includes('to=')), true);
    assert.equal(requestedUrls.some((u) => u.includes('from=')), true);
  });
});
