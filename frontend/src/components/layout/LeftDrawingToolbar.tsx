import {
  Crosshair,
  GitBranch,
  Magnet,
  Minus,
  MousePointer,
  Redo2,
  SeparatorVertical,
  SlidersHorizontal,
  Square,
  Trash2,
  TrendingUp,
  Type,
  Undo2,
} from 'lucide-react';
import type { DrawingToolType } from '@charting/shared';
import { useChartStore } from '../../stores/chart.store';
import { useDrawingStore } from '../../stores/drawing.store';

interface ToolButtonDef {
  id: DrawingToolType;
  label: string;
}

const TOOLS: readonly ToolButtonDef[] = [
  { id: 'crosshair', label: 'Crosshair' },
  { id: 'cursor', label: 'Cursor / Select' },
  { id: 'trendline', label: 'Trendline' },
  { id: 'hline', label: 'Horizontal Line' },
  { id: 'vline', label: 'Vertical Line' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'fib_retracement', label: 'Fibonacci Retracement' },
  { id: 'fib_extension', label: 'Fibonacci Extension' },
  { id: 'text', label: 'Text Annotation' },
];

function ToolIcon({ id }: { id: DrawingToolType }) {
  const cls = 'h-4 w-4';
  switch (id) {
    case 'crosshair':
      return <Crosshair className={cls} />;
    case 'cursor':
      return <MousePointer className={cls} />;
    case 'trendline':
      return <TrendingUp className={cls} />;
    case 'hline':
      return <Minus className={cls} />;
    case 'vline':
      return <SeparatorVertical className={cls} />;
    case 'rectangle':
      return <Square className={cls} />;
    case 'fib_retracement':
      return <SlidersHorizontal className={cls} />;
    case 'fib_extension':
      return <GitBranch className={cls} />;
    case 'text':
      return <Type className={cls} />;
  }
}

export function LeftDrawingToolbar() {
  const open = useChartStore((s) => s.leftSidebarOpen);
  const instrument = useChartStore((s) => s.selectedInstrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const setCrosshairMode = useChartStore((s) => s.setCrosshairMode);

  const activeTool = useDrawingStore((s) => s.activeTool);
  const magnetEnabled = useDrawingStore((s) => s.magnetEnabled);
  const setActiveTool = useDrawingStore((s) => s.setActiveTool);
  const toggleMagnet = useDrawingStore((s) => s.toggleMagnet);
  const undo = useDrawingStore((s) => s.undo);
  const redo = useDrawingStore((s) => s.redo);
  const clearScopeDrawings = useDrawingStore((s) => s.clearScopeDrawings);
  const canUndo = useDrawingStore((s) => s.canUndo(instrument, timeframe));
  const canRedo = useDrawingStore((s) => s.canRedo(instrument, timeframe));

  if (!open) return null;

  return (
    <aside
      aria-label="Drawing Toolbar"
      className="flex w-11 shrink-0 flex-col items-center justify-between border-r border-[#2a2e39] bg-[#1e222d] py-2 select-none"
    >
      <div className="flex flex-col items-center gap-1">
        {TOOLS.map((tool, index) => {
          const isActive = activeTool === tool.id;
          return (
            <div key={tool.id} className="flex flex-col items-center">
              {index === 2 && <div className="my-1 h-px w-6 bg-[#2a2e39]" />}
              <button
                type="button"
                onClick={() => {
                  setActiveTool(tool.id);
                  setCrosshairMode(magnetEnabled ? 'magnet' : 'normal');
                }}
                title={tool.label}
                className={`flex h-8 w-8 items-center justify-center rounded transition-colors ${
                  isActive
                    ? 'bg-[#2962ff]/20 text-[#2962ff]'
                    : 'text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white'
                }`}
              >
                <ToolIcon id={tool.id} />
              </button>
            </div>
          );
        })}

        <div className="my-1 h-px w-6 bg-[#2a2e39]" />

        {/* Magnet Snap Toggle */}
        <button
          type="button"
          onClick={() => {
            toggleMagnet();
            setCrosshairMode(!magnetEnabled ? 'magnet' : 'normal');
          }}
          title="Snap Drawings & Crosshair to Candle OHLC (Magnet)"
          className={`flex h-8 w-8 items-center justify-center rounded transition-colors ${
            magnetEnabled
              ? 'bg-[#2962ff]/20 text-[#2962ff]'
              : 'text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white'
          }`}
        >
          <Magnet className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom History & Clear Controls */}
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          disabled={!canUndo}
          onClick={() => undo(instrument, timeframe)}
          title="Undo Drawing (Ctrl+Z)"
          className="flex h-8 w-8 items-center justify-center rounded text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white disabled:cursor-not-allowed disabled:text-[#4c525e]"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={() => redo(instrument, timeframe)}
          title="Redo Drawing (Ctrl+Y)"
          className="flex h-8 w-8 items-center justify-center rounded text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white disabled:cursor-not-allowed disabled:text-[#4c525e]"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => clearScopeDrawings(instrument, timeframe)}
          title="Clear All Drawings on This Chart"
          className="flex h-8 w-8 items-center justify-center rounded text-[#b2b5be] hover:bg-[#ef5350]/20 hover:text-[#ef5350]"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}