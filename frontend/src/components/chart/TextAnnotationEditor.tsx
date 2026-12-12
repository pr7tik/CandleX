import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { useChartStore } from '../../stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../../stores/useDrawingStore';

const FONT_SIZES = [11, 12, 14, 16] as const;

export function TextAnnotationEditor() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const chartKey = getDrawingChartKey(instrumentId, timeframe);

  const editingId = useDrawingStore((s) => s.editingTextDrawingId);
  const drawings = useDrawingStore((s) => s.drawingsByChartKey[chartKey]);
  const setEditingId = useDrawingStore((s) => s.setEditingTextDrawingId);
  const updateDrawing = useDrawingStore((s) => s.updateDrawing);
  const deleteDrawing = useDrawingStore((s) => s.deleteDrawing);

  const target = drawings?.find((d) => d.id === editingId) ?? null;

  const [draftText, setDraftText] = useState('');
  const [fontSize, setFontSize] = useState<number>(12);

  useEffect(() => {
    if (target) {
      setDraftText(target.text ?? '');
      setFontSize(target.style.fontSize ?? 12);
    }
  }, [target]);

  if (!target) return null;

  const handleSave = () => {
    const clean = draftText.trim() || 'Annotation';
    updateDrawing(
      chartKey,
      target.id,
      (d) => ({
        ...d,
        text: clean,
        style: { ...d.style, fontSize },
      }),
      true,
    );
    setEditingId(null);
  };

  return (
    <div
      data-chart-ui="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Text Annotation"
    >
      <div className="w-full max-w-sm rounded-md border border-[#242429] bg-[#0b0b0d] text-[#d1d4dc] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1c1c1f] px-3 py-2">
          <span className="text-xs font-semibold text-[#e5e7eb]">Text Annotation</span>
          <button
            type="button"
            onClick={() => setEditingId(null)}
            className="rounded p-1 text-[#787b86] hover:bg-[#16161a] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          <textarea
            autoFocus
            rows={3}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSave();
              } else if (e.key === 'Escape') {
                setEditingId(null);
              }
            }}
            placeholder="Enter annotation text..."
            className="w-full rounded border border-[#242429] bg-black p-2 text-xs text-[#e5e7eb] placeholder-[#555760] focus:border-[#4b4b55] focus:outline-none"
          />

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#787b86]">Font Size</span>
            <div className="flex items-center gap-1">
              {FONT_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontSize(sz)}
                  className={`rounded px-2 py-0.5 text-[11px] ${
                    fontSize === sz
                      ? 'bg-[#1c1c21] text-white'
                      : 'text-[#787b86] hover:bg-[#16161a]'
                  }`}
                >
                  {sz}px
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#1c1c1f] px-3 py-2">
          <button
            type="button"
            disabled={target.locked}
            onClick={() => {
              deleteDrawing(chartKey, target.id);
              setEditingId(null);
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/15 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded bg-sky-600 px-3 py-1 text-xs font-medium text-white hover:bg-sky-500"
            >
              <Check className="h-3.5 w-3.5" />
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
