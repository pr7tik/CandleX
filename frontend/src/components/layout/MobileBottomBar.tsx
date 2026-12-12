import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Redo2, Settings, Undo2 } from 'lucide-react';
import type { DrawingObject } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../../stores/useDrawingStore';
import { useReplayStore } from '../../stores/useReplayStore';
import { useFullscreen } from '../../utils/fullscreen';

const EMPTY_HISTORY: DrawingObject[][] = [];

/** Tilted pencil drawing a curved stroke underneath, matching the mobile reference bar. */
function MobileDrawingsPenIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M15.8 3.8a2.1 2.1 0 0 1 3 3L9.6 16l-4 .9.9-4 9.3-9.1Z" />
      <path d="m14 5.6 3 3" />
      <path d="M4.5 20.2c2.2-1.2 4.3-1.2 6.4 0 2.1 1.1 4.2 1.1 6.6-.2" />
    </svg>
  );
}

/** Double-rewind replay icon matching the desktop TopToolbar Replay button. */
function MobileReplayIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.45}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.5 4.5 3 9l5.5 4.5V4.5Z" />
      <path d="M15 4.5 9.5 9l5.5 4.5V4.5Z" />
    </svg>
  );
}

interface MobileBottomBarProps {
  drawingsOpen: boolean;
  onToggleDrawings: () => void;
}

export function MobileBottomBar({ drawingsOpen, onToggleDrawings }: MobileBottomBarProps) {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const settingsModalOpen = useChartStore((s) => s.settingsModalOpen);
  const setSettingsModalOpen = useChartStore((s) => s.setSettingsModalOpen);

  const replayActive = useReplayStore((s) => s.active);
  const startReplay = useReplayStore((s) => s.startReplay);
  const exitReplay = useReplayStore((s) => s.exitReplay);

  const chartKey = getDrawingChartKey(instrumentId, timeframe);
  const activeTool = useDrawingStore((s) => s.activeTool);
  const eraserMode = useDrawingStore((s) => s.eraserMode);
  const undoStack = useDrawingStore((s) => s.undoStackByChartKey[chartKey]) ?? EMPTY_HISTORY;
  const redoStack = useDrawingStore((s) => s.redoStackByChartKey[chartKey]) ?? EMPTY_HISTORY;
  const undo = useDrawingStore((s) => s.undo);
  const redo = useDrawingStore((s) => s.redo);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!isMobile) return null;

  const hasActiveDrawingTool =
    eraserMode || (activeTool !== 'crosshair' && activeTool !== 'cursor');

  return (
    <footer
      data-testid="mobile-bottom-bar"
      aria-label="Mobile chart actions"
      className="sm:hidden flex h-11 shrink-0 items-center justify-around border-t border-white/15 bg-black px-1.5 select-none"
    >
      {/* 1. Drawing Tools Sheet Trigger */}
      <button
        type="button"
        data-testid="mobile-bottom-drawings-btn"
        onClick={onToggleDrawings}
        aria-label="Drawing tools"
        aria-expanded={drawingsOpen}
        title="Drawing tools"
        className={`relative flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${
          drawingsOpen || hasActiveDrawingTool
            ? 'bg-[#222228] text-white'
            : 'text-[#e5e7eb] active:bg-[#1a1a20] hover:text-white'
        }`}
      >
        <MobileDrawingsPenIcon className="h-[20px] w-[20px]" />
        {hasActiveDrawingTool && (
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-sky-400" />
        )}
      </button>

      {/* 2. Bar Replay Trigger */}
      <button
        type="button"
        data-testid="mobile-bottom-replay-btn"
        onClick={() => (replayActive ? exitReplay() : startReplay())}
        aria-label={replayActive ? 'Exit Bar Replay' : 'Bar Replay'}
        aria-pressed={replayActive}
        title={replayActive ? 'Exit Bar Replay' : 'Bar Replay'}
        className={`relative flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${
          replayActive
            ? 'bg-[#222228] text-white'
            : 'text-[#e5e7eb] active:bg-[#1a1a20] hover:text-white'
        }`}
      >
        <MobileReplayIcon className="h-[20px] w-[20px]" />
        {replayActive && (
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-sky-400" />
        )}
      </button>

      {/* 3. Settings Modal Trigger */}
      <button
        type="button"
        data-testid="mobile-bottom-settings-btn"
        onClick={() => setSettingsModalOpen(true)}
        aria-label="Chart settings"
        aria-expanded={settingsModalOpen}
        title="Settings"
        className={`flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${
          settingsModalOpen
            ? 'bg-[#222228] text-white'
            : 'text-[#e5e7eb] active:bg-[#1a1a20] hover:text-white'
        }`}
      >
        <Settings className="h-[19px] w-[19px]" />
      </button>

      {/* 4. Fullscreen Mode Toggle */}
      <button
        type="button"
        data-testid="mobile-bottom-fullscreen-btn"
        onClick={toggleFullscreen}
        aria-label={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
        aria-pressed={isFullscreen}
        title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
        className={`flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${
          isFullscreen
            ? 'bg-[#222228] text-white'
            : 'text-[#e5e7eb] active:bg-[#1a1a20] hover:text-white'
        }`}
      >
        {isFullscreen ? (
          <Minimize2 className="h-[19px] w-[19px]" />
        ) : (
          <Maximize2 className="h-[19px] w-[19px]" />
        )}
      </button>

      {/* Vertical Divider */}
      <div className="h-5 w-px bg-[#26262c] shrink-0" aria-hidden="true" />

      {/* 5. Undo Drawing */}
      <button
        type="button"
        data-testid="mobile-bottom-undo-btn"
        disabled={undoStack.length === 0}
        onClick={() => undo(chartKey)}
        aria-label="Undo drawing"
        title="Undo drawing"
        className="flex h-9 w-10 items-center justify-center rounded-lg text-[#d1d4dc] transition-colors active:bg-[#1a1a20] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <Undo2 className="h-[19px] w-[19px]" />
      </button>

      {/* 6. Redo Drawing */}
      <button
        type="button"
        data-testid="mobile-bottom-redo-btn"
        disabled={redoStack.length === 0}
        onClick={() => redo(chartKey)}
        aria-label="Redo drawing"
        title="Redo drawing"
        className="flex h-9 w-10 items-center justify-center rounded-lg text-[#d1d4dc] transition-colors active:bg-[#1a1a20] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <Redo2 className="h-[19px] w-[19px]" />
      </button>
    </footer>
  );
}
