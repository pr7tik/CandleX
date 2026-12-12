import { Eye, EyeOff, Lock, Trash2, Unlock, X } from 'lucide-react';
import type { DrawingObject } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../../stores/useDrawingStore';

const EMPTY_DRAWINGS: DrawingObject[] = [];

const TOOL_NAMES: Record<string, string> = {
  trendline: 'Lines',
  vertical_line: 'Vertical Line',
  rectangle: 'Rectangle',
  fib_retracement: 'Fib Trace',
  fib_extension: 'Fib Extension',
  long_position: 'Long position',
  short_position: 'Short position',
  text: 'Text Note',
  brush: 'Brush',
  highlighter: 'Highlighter',
  arrow_marker: 'Arrow marker',
  arrow: 'Arrow',
  path: 'Path',
  circle: 'Circle',
  ellipse: 'Ellipse',
};

export function DrawingObjectsPopover() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const chartKey = getDrawingChartKey(instrumentId, timeframe);

  const open = useDrawingStore((s) => s.objectsPanelOpen);
  const setOpen = useDrawingStore((s) => s.setObjectsPanelOpen);
  const drawings = useDrawingStore((s) => s.drawingsByChartKey[chartKey]) ?? EMPTY_DRAWINGS;
  const selectedDrawingId = useDrawingStore((s) => s.selectedDrawingId);
  const selectDrawing = useDrawingStore((s) => s.selectDrawing);
  const toggleDrawingVisibility = useDrawingStore((s) => s.toggleDrawingVisibility);
  const toggleDrawingLock = useDrawingStore((s) => s.toggleDrawingLock);
  const deleteDrawing = useDrawingStore((s) => s.deleteDrawing);
  const clearChartDrawings = useDrawingStore((s) => s.clearChartDrawings);

  if (!open) return null;

  return (
    <div
      data-chart-ui="true"
      className="absolute bottom-[116px] sm:bottom-24 left-3 z-30 w-64 rounded-md border border-[#242429] bg-[#0b0b0d]/95 text-xs text-[#d1d4dc] shadow-2xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between border-b border-[#1c1c1f] px-3 py-2">
        <span className="font-semibold text-[11px] text-[#e5e7eb]">
          Drawings ({drawings.length}) · {instrumentId}
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded p-0.5 text-[#787b86] hover:bg-[#16161a] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="max-h-60 overflow-y-auto divide-y divide-[#161619]">
        {drawings.length === 0 ? (
          <div className="px-3 py-5 text-center text-[11px] text-[#63666f]">
            No drawings on this instrument.
          </div>
        ) : (
          drawings.map((d) => {
            const selected = d.id === selectedDrawingId;
            return (
              <div
                key={d.id}
                onClick={() => selectDrawing(d.id)}
                className={`flex items-center justify-between px-2.5 py-1.5 cursor-pointer ${
                  selected ? 'bg-[#1c1c21]' : 'hover:bg-[#141418]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/20"
                    style={{ backgroundColor: d.style.color }}
                  />
                  <span className="truncate text-[11px]">
                    {d.toolType === 'text' && d.text
                      ? `Text: ${d.text}`
                      : TOOL_NAMES[d.toolType] ?? d.toolType}
                  </span>
                  <span className="shrink-0 rounded bg-[#18181d] px-1 py-0.5 text-[9.5px] font-medium text-[#8e929e]">
                    {d.timeframe}
                  </span>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    title={d.visible ? 'Hide' : 'Show'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleDrawingVisibility(chartKey, d.id);
                    }}
                    className="rounded p-1 text-[#787b86] hover:bg-[#232329] hover:text-white"
                  >
                    {d.visible ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3 text-amber-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    title={d.locked ? 'Unlock' : 'Lock'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleDrawingLock(chartKey, d.id);
                    }}
                    className={`rounded p-1 hover:bg-[#232329] ${
                      d.locked ? 'text-amber-400' : 'text-[#787b86] hover:text-white'
                    }`}
                  >
                    {d.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    disabled={d.locked}
                    title={d.locked ? 'Unlock to delete' : 'Delete'}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteDrawing(chartKey, d.id);
                    }}
                    className="rounded p-1 text-[#787b86] hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-35"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {drawings.length > 0 && (
        <div className="flex items-center justify-end border-t border-[#1c1c1f] px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => clearChartDrawings(chartKey)}
            className="text-[11px] text-rose-400 hover:text-rose-300"
          >
            Clear Unlocked Drawings
          </button>
        </div>
      )}
    </div>
  );
}
