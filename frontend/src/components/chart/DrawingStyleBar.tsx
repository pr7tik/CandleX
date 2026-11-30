import { Eye, EyeOff, Lock, Pencil, Trash2, Unlock } from 'lucide-react';
import type { ChartDrawing, Timeframe } from '@charting/shared';
import { useDrawingStore } from '../../stores/drawing.store';

const PALETTE = [
  '#2962ff',
  '#26a69a',
  '#ef5350',
  '#f59e0b',
  '#a855f7',
  '#ec4899',
  '#d1d4dc',
];

interface DrawingStyleBarProps {
  drawing: ChartDrawing;
  instrument: string;
  timeframe: Timeframe;
  onEditText: (drawing: ChartDrawing) => void;
}

export function DrawingStyleBar({
  drawing,
  instrument,
  timeframe,
  onEditText,
}: DrawingStyleBarProps) {
  const updateDrawing = useDrawingStore((s) => s.updateDrawing);
  const updateDrawingStyle = useDrawingStore((s) => s.updateDrawingStyle);
  const deleteDrawing = useDrawingStore((s) => s.deleteDrawing);

  return (
    <div className="absolute top-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-md border border-[#2a2e39] bg-[#1e222d]/95 px-2.5 py-1.5 shadow-xl backdrop-blur-xs">
      <span className="mr-1 text-[11px] font-medium text-[#9598a1] capitalize">
        {drawing.toolType.replace('_', ' ')}
      </span>

      <div className="h-4 w-px bg-[#2a2e39]" />

      {/* Color Swatches */}
      <div className="flex items-center gap-1">
        {PALETTE.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => updateDrawingStyle(instrument, timeframe, drawing.id, { color: hex })}
            title={`Color ${hex}`}
            className={`h-4 w-4 rounded-full border transition-transform ${
              drawing.style.color === hex
                ? 'scale-110 border-white'
                : 'border-[#2a2e39] hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>

      <div className="h-4 w-px bg-[#2a2e39]" />

      {/* Line Width */}
      <div className="flex items-center gap-0.5">
        {([1, 2, 3, 4] as const).map((w) => (
          <button
            key={w}
            type="button"
            onClick={() =>
              updateDrawingStyle(instrument, timeframe, drawing.id, { lineWidth: w })
            }
            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
              drawing.style.lineWidth === w
                ? 'bg-[#2962ff]/25 text-white'
                : 'text-[#9598a1] hover:bg-[#2a2e39]'
            }`}
          >
            {w}px
          </button>
        ))}
      </div>

      {drawing.toolType === 'text' && (
        <>
          <div className="h-4 w-px bg-[#2a2e39]" />
          <button
            type="button"
            onClick={() => onEditText(drawing)}
            title="Edit Text"
            className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-[#d1d4dc] hover:bg-[#2a2e39]"
          >
            <Pencil className="h-3 w-3" />
            <span>Edit</span>
          </button>
        </>
      )}

      <div className="h-4 w-px bg-[#2a2e39]" />

      {/* Visibility Toggle */}
      <button
        type="button"
        onClick={() =>
          updateDrawing(instrument, timeframe, drawing.id, {
            visible: !drawing.visible,
          })
        }
        title={drawing.visible ? 'Hide Drawing' : 'Show Drawing'}
        className="flex h-6 w-6 items-center justify-center rounded text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white"
      >
        {drawing.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
      </button>

      {/* Lock Toggle */}
      <button
        type="button"
        onClick={() =>
          updateDrawing(instrument, timeframe, drawing.id, {
            locked: !drawing.locked,
          })
        }
        title={drawing.locked ? 'Unlock Drawing' : 'Lock Drawing'}
        className={`flex h-6 w-6 items-center justify-center rounded hover:bg-[#2a2e39] ${
          drawing.locked ? 'text-amber-400' : 'text-[#b2b5be] hover:text-white'
        }`}
      >
        {drawing.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </button>

      {/* Delete */}
      <button
        type="button"
        onClick={() => deleteDrawing(instrument, timeframe, drawing.id)}
        title="Delete Drawing (Del)"
        className="flex h-6 w-6 items-center justify-center rounded text-[#ef5350] hover:bg-[#ef5350]/20"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}