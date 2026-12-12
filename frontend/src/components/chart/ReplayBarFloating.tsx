import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  FastForward,
  Pause,
  Play,
  Scissors,
  StepForward,
  X,
} from 'lucide-react';
import { getTimeframeConfig } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { useMarketStore } from '../../stores/useMarketStore';
import {
  REPLAY_SPEED_OPTIONS,
  hasMoreReplayCandles,
  useReplayStore,
} from '../../stores/useReplayStore';

export function ReplayBarFloating() {
  const active = useReplayStore((s) => s.active);
  const selecting = useReplayStore((s) => s.selecting);
  const cutTime = useReplayStore((s) => s.cutTime);
  const isPlaying = useReplayStore((s) => s.isPlaying);
  const speed = useReplayStore((s) => s.speed);

  const enterSelectMode = useReplayStore((s) => s.enterSelectMode);
  const cancelSelectMode = useReplayStore((s) => s.cancelSelectMode);
  const togglePlay = useReplayStore((s) => s.togglePlay);
  const setPlaying = useReplayStore((s) => s.setPlaying);
  const setSpeed = useReplayStore((s) => s.setSpeed);
  const stepForward = useReplayStore((s) => s.stepForward);
  const exitReplay = useReplayStore((s) => s.exitReplay);

  const candles = useMarketStore((s) => s.candles);
  const timeframe = useChartStore((s) => s.timeframe);

  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const speedMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!speedMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setSpeedMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [speedMenuOpen]);

  useEffect(() => {
    if (!active) {
      setSpeedMenuOpen(false);
    }
  }, [active]);

  if (!active) return null;

  const tfLabel = getTimeframeConfig(timeframe).label;
  const hasCut = cutTime !== null;
  const canAdvance = hasCut && hasMoreReplayCandles(candles, cutTime);

  return (
    <div
      data-chart-ui="true"
      data-testid="replay-floating-bar"
      className="absolute bottom-9 left-1/2 z-30 -translate-x-1/2 flex max-w-[calc(100%-16px)] flex-wrap items-center justify-center gap-1 rounded-lg border border-[#242429] bg-[#0b0b0d]/95 px-1.5 sm:px-2 py-1 sm:py-1.5 text-xs text-[#d1d4dc] shadow-2xl backdrop-blur-md select-none"
      aria-label="Bar Replay controls"
    >
      <button
        type="button"
        data-testid="replay-select-bar-btn"
        onClick={() => (selecting ? cancelSelectMode() : enterSelectMode())}
        title={selecting ? 'Cancel bar selection (Esc)' : 'Click on chart to choose replay start bar'}
        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
          selecting
            ? 'bg-blue-600 text-white shadow-sm'
            : 'bg-[#18181c] text-[#e5e7eb] hover:bg-[#232329]'
        }`}
      >
        <Scissors className="h-3.5 w-3.5" />
        <span>Select bar</span>
      </button>

      <div className="mx-0.5 h-4 w-px bg-[#222227]" />

      <button
        type="button"
        data-testid="replay-play-pause-btn"
        onClick={togglePlay}
        disabled={!canAdvance}
        title={
          !hasCut
            ? 'Select a starting bar on the chart first'
            : !canAdvance
              ? 'Reached latest candle'
              : isPlaying
                ? 'Pause replay (Space)'
                : 'Play replay (Space)'
        }
        className={`rounded p-1.5 transition-colors ${
          !canAdvance
            ? 'cursor-not-allowed text-[#4b4b55]'
            : isPlaying
              ? 'bg-[#1c1c21] text-white hover:bg-[#26262d]'
              : 'text-[#d1d4dc] hover:bg-[#16161a]'
        }`}
      >
        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>

      <button
        type="button"
        data-testid="replay-step-forward-btn"
        onClick={() => {
          if (isPlaying) setPlaying(false);
          stepForward(candles);
        }}
        disabled={!canAdvance}
        title={
          !hasCut
            ? 'Select a starting bar on the chart first'
            : !canAdvance
              ? 'Reached latest candle'
              : 'Step forward 1 candle'
        }
        className={`rounded p-1.5 transition-colors ${
          !canAdvance
            ? 'cursor-not-allowed text-[#4b4b55]'
            : 'text-[#d1d4dc] hover:bg-[#16161a]'
        }`}
      >
        <StepForward className="h-3.5 w-3.5" />
      </button>

      <div className="relative" ref={speedMenuRef}>
        <button
          type="button"
          data-testid="replay-speed-btn"
          onClick={() => setSpeedMenuOpen((prev) => !prev)}
          title={`Replay speed (${speed}x = ${speed} candle${speed === 1 ? '' : 's'}/sec)`}
          className="inline-flex items-center gap-0.5 rounded px-2 py-1 text-[11px] font-medium tabular-nums text-[#d1d4dc] hover:bg-[#16161a]"
        >
          <span>{speed}x</span>
          <ChevronDown className="h-3 w-3 text-[#787b86]" />
        </button>

        {speedMenuOpen && (
          <div className="absolute bottom-9 left-0 z-40 w-40 rounded-md border border-[#242429] bg-[#0b0b0d] py-1 shadow-2xl">
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#63666f]">
              Replay Speed
            </div>
            {REPLAY_SPEED_OPTIONS.map((option) => {
              const selected = option === speed;
              const perSecLabel =
                option === 1 ? '1 bar / sec' : `${option} bars / sec`;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setSpeed(option);
                    setSpeedMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                    selected
                      ? 'bg-[#1c1c21] font-medium text-white'
                      : 'text-[#b2b5be] hover:bg-[#16161a]'
                  }`}
                >
                  <span className="tabular-nums">{option}x</span>
                  <span className="flex items-center gap-1.5 text-[10px] text-[#787b86]">
                    <span>{perSecLabel}</span>
                    {selected && <Check className="h-3 w-3 text-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <span
        className="rounded bg-[#18181c] px-1.5 py-0.5 text-[11px] font-medium text-[#b2b5be]"
        title={`Current replay timeframe: ${tfLabel}`}
      >
        {tfLabel}
      </span>

      <button
        type="button"
        data-testid="replay-jump-realtime-btn"
        onClick={exitReplay}
        title="Jump to real-time & exit replay"
        className="rounded p-1.5 text-[#b2b5be] hover:bg-[#16161a] hover:text-white"
      >
        <FastForward className="h-3.5 w-3.5" />
      </button>

      <div className="mx-0.5 h-4 w-px bg-[#222227]" />

      <button
        type="button"
        data-testid="replay-close-btn"
        onClick={exitReplay}
        title="Exit Bar Replay"
        className="rounded p-1.5 text-[#787b86] hover:bg-[#16161a] hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
