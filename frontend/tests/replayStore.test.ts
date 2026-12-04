import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Candle } from '@candlex/shared';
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
