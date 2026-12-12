import { create } from 'zustand';
import type { Candle } from '@candlex/shared';

export const REPLAY_SPEED_OPTIONS = [0.5, 1, 2, 3, 5, 10] as const;

export function getReplayIntervalMs(speed: number): number {
  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;
  return Math.max(50, Math.round(1000 / safeSpeed));
}

export function getVisibleCandlesForReplay(
  candles: readonly Candle[],
  active: boolean,
  cutTime: number | null,
  selecting = false,
): Candle[] {
  if (!active || selecting || cutTime === null || candles.length === 0) {
    return candles as Candle[];
  }

  let cutIdx = -1;
  for (let i = candles.length - 1; i >= 0; i -= 1) {
    if (candles[i].time <= cutTime) {
      cutIdx = i;
      break;
    }
  }

  if (cutIdx < 0) {
    return [candles[0]];
  }
  return candles.slice(0, cutIdx + 1);
}

export function getNextReplayCandle(
  candles: readonly Candle[],
  cutTime: number | null,
): { candle: Candle; hasMoreAfter: boolean } | null {
  if (cutTime === null || candles.length === 0) return null;

  for (let i = 0; i < candles.length; i += 1) {
    if (candles[i].time > cutTime) {
      return {
        candle: candles[i],
        hasMoreAfter: i < candles.length - 1,
      };
    }
  }
  return null;
}

export function hasMoreReplayCandles(
  candles: readonly Candle[],
  cutTime: number | null,
): boolean {
  if (cutTime === null || candles.length === 0) return false;
  return candles[candles.length - 1].time > cutTime;
}

interface ReplayState {
  active: boolean;
  selecting: boolean;
  cutTime: number | null;
  isPlaying: boolean;
  speed: number;

  startReplay: () => void;
  enterSelectMode: () => void;
  cancelSelectMode: () => void;
  cutAtTime: (timeSec: number) => void;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  setSpeed: (speed: number) => void;
  stepForward: (candles: readonly Candle[]) => Candle | null;
  exitReplay: () => void;
}

export const useReplayStore = create<ReplayState>((set, get) => ({
  active: false,
  selecting: false,
  cutTime: null,
  isPlaying: false,
  speed: 1,

  startReplay: () =>
    set({
      active: true,
      selecting: true,
      cutTime: null,
      isPlaying: false,
    }),

  enterSelectMode: () =>
    set({
      active: true,
      selecting: true,
      isPlaying: false,
    }),

  cancelSelectMode: () =>
    set((state) => {
      if (state.cutTime === null) {
        return {
          active: false,
          selecting: false,
          cutTime: null,
          isPlaying: false,
        };
      }
      return { selecting: false };
    }),

  cutAtTime: (timeSec) =>
    set({
      active: true,
      selecting: false,
      cutTime: timeSec,
      isPlaying: false,
    }),

  togglePlay: () =>
    set((state) => {
      if (!state.active || state.cutTime === null) return state;
      return {
        isPlaying: !state.isPlaying,
        selecting: false,
      };
    }),

  setPlaying: (isPlaying) => set({ isPlaying }),

  setSpeed: (speed) => set({ speed }),

  stepForward: (candles) => {
    const state = get();
    if (!state.active || state.cutTime === null) return null;

    const next = getNextReplayCandle(candles, state.cutTime);
    if (!next) {
      if (state.isPlaying) {
        set({ isPlaying: false });
      }
      return null;
    }

    set({
      cutTime: next.candle.time,
      selecting: false,
      isPlaying: next.hasMoreAfter ? state.isPlaying : false,
    });
    return next.candle;
  },

  exitReplay: () =>
    set({
      active: false,
      selecting: false,
      cutTime: null,
      isPlaying: false,
    }),
}));
