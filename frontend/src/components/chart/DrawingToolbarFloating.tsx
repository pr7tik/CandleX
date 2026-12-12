import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Trash2, Type, Unlock } from 'lucide-react';
import type { DrawingLineStyle } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../../stores/useDrawingStore';
import { ColorPaletteButton } from '../common/ColorPalettePopover';

const LINE_WIDTHS = [1, 2, 3, 4] as const;

const TOOL_LABELS: Record<string, string> = {
  trendline: 'Trendline',
  ray: 'Ray',
  info_line: 'Info line',
  extended_line: 'Extended line',
  trend_angle: 'Trend angle',
  horizontal_line: 'Horizontal line',
  horizontal_ray: 'Horizontal ray',
  vertical_line: 'Vertical line',
  crossline: 'Crossline',
  parallel_channel: 'Parallel channel',
  regression_trend: 'Regression trend',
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
  arrow_mark_up: 'Arrow mark up',
  arrow_mark_down: 'Arrow mark down',
  path: 'Path',
  circle: 'Circle',
  ellipse: 'Ellipse',
  rotated_rectangle: 'Rotated rectangle',
  polyline: 'Polyline',
  triangle: 'Triangle',
  arc: 'Arc',
  curve: 'Curve',
  double_curve: 'Double curve',
};

export function DrawingToolbarFloating() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const showQuickToolsBar = useChartStore((s) => s.settings.showQuickToolsBar ?? true);
  const chartKey = getDrawingChartKey(instrumentId, timeframe);

  const drawings = useDrawingStore((s) => s.drawingsByChartKey[chartKey]);
  const selectedDrawingId = useDrawingStore((s) => s.selectedDrawingId);
  const lockAllDrawings = useDrawingStore((s) => s.lockAllDrawings);
  const favoriteTools = useDrawingStore((s) => s.favoriteTools);
  const quickToolsBarPos = useDrawingStore((s) => s.quickToolsBarPos);
  const updateDrawingStyle = useDrawingStore((s) => s.updateDrawingStyle);
  const toggleDrawingVisibility = useDrawingStore((s) => s.toggleDrawingVisibility);
  const toggleDrawingLock = useDrawingStore((s) => s.toggleDrawingLock);
  const deleteDrawing = useDrawingStore((s) => s.deleteDrawing);
  const setEditingTextDrawingId = useDrawingStore((s) => s.setEditingTextDrawingId);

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

  const selected = drawings?.find((d) => d.id === selectedDrawingId) ?? null;
  if (!selected) return null;

  const isLocked = selected.locked || lockAllDrawings;

  const isPosition =
    selected.toolType === 'long_position' || selected.toolType === 'short_position';
  const isLong = selected.toolType === 'long_position';
  const upColor = selected.style.upColor ?? (isLong ? '#089981' : '#f23645');
  const downColor = selected.style.downColor ?? (isLong ? '#f23645' : '#089981');

  const hasSeparateFillColor =
    selected.toolType === 'rectangle' ||
    selected.toolType === 'rotated_rectangle' ||
    selected.toolType === 'triangle' ||
    selected.toolType === 'parallel_channel' ||
    selected.toolType === 'regression_trend' ||
    selected.toolType === 'circle' ||
    selected.toolType === 'ellipse' ||
    selected.toolType === 'arrow_marker';

  const hasFill =
    hasSeparateFillColor ||
    selected.toolType === 'highlighter' ||
    selected.toolType === 'fib_retracement' ||
    selected.toolType === 'fib_extension' ||
    isPosition;

  const quickBarInTopBand =
    showQuickToolsBar &&
    favoriteTools.length > 0 &&
    (!quickToolsBarPos || quickToolsBarPos.y < 116);
  const desktopTopStyle =
    quickBarInTopBand && !isMobile && quickToolsBarPos
      ? { top: Math.max(64, quickToolsBarPos.y + 52) }
      : undefined;

  return (
    <div
      data-chart-ui="true"
      data-testid="drawing-floating-toolbar"
      style={desktopTopStyle}
      className={`absolute ${
        quickBarInTopBand ? 'top-16 sm:top-[116px]' : 'top-16'
      } right-2 sm:right-[92px] z-20 flex flex-wrap items-center gap-1.5 rounded-md border border-[#242429] bg-[#0b0b0d]/95 px-2 sm:px-2.5 py-1.5 text-xs text-[#d1d4dc] shadow-2xl backdrop-blur-sm max-w-[calc(100%-16px)] sm:max-w-[58%]`}
    >
      <span className="font-semibold text-[11px] text-[#e5e7eb] pr-1">
        {TOOL_LABELS[selected.toolType] ?? selected.toolType}
      </span>

      <div className="h-4 w-px bg-[#222227]" />

      {isPosition ? (
        <>
          <ColorPaletteButton
            label="Up"
            color={upColor}
            disabled={isLocked}
            opacity={selected.style.fillOpacity ?? 0.22}
            onOpacityChange={(fillOpacity) =>
              updateDrawingStyle(chartKey, selected.id, { fillOpacity })
            }
            onChange={(colorHex) =>
              updateDrawingStyle(chartKey, selected.id, { upColor: colorHex })
            }
          />

          <ColorPaletteButton
            label="Down"
            color={downColor}
            disabled={isLocked}
            opacity={selected.style.fillOpacity ?? 0.22}
            onOpacityChange={(fillOpacity) =>
              updateDrawingStyle(chartKey, selected.id, { fillOpacity })
            }
            onChange={(colorHex) =>
              updateDrawingStyle(chartKey, selected.id, { downColor: colorHex })
            }
          />

          <ColorPaletteButton
            label="Line"
            color={selected.style.color}
            disabled={isLocked}
            onChange={(colorHex) =>
              updateDrawingStyle(chartKey, selected.id, { color: colorHex })
            }
          />
        </>
      ) : hasSeparateFillColor ? (
        <>
          <ColorPaletteButton
            label="Border"
            color={selected.style.color}
            disabled={isLocked}
            onChange={(colorHex) =>
              updateDrawingStyle(chartKey, selected.id, {
                color: colorHex,
                fillColor: selected.style.fillColor ?? selected.style.color,
              })
            }
          />

          <ColorPaletteButton
            label="Fill"
            color={selected.style.fillColor ?? selected.style.color}
            disabled={isLocked}
            opacity={selected.style.fillOpacity ?? 0.14}
            onOpacityChange={(fillOpacity) =>
              updateDrawingStyle(chartKey, selected.id, { fillOpacity })
            }
            onChange={(colorHex) =>
              updateDrawingStyle(chartKey, selected.id, { fillColor: colorHex })
            }
          />
        </>
      ) : (
        <ColorPaletteButton
          label="Color"
          color={selected.style.color}
          disabled={isLocked}
          opacity={hasFill ? (selected.style.fillOpacity ?? 0.14) : undefined}
          onOpacityChange={
            hasFill
              ? (fillOpacity) => updateDrawingStyle(chartKey, selected.id, { fillOpacity })
              : undefined
          }
          onChange={(colorHex) =>
            updateDrawingStyle(chartKey, selected.id, {
              color: colorHex,
              fillColor: colorHex,
            })
          }
        />
      )}

      <div className="h-4 w-px bg-[#222227]" />

      {/* Line Thickness */}
      <div className="flex items-center gap-0.5" title="Line thickness">
        {LINE_WIDTHS.map((w) => (
          <button
            key={w}
            type="button"
            disabled={isLocked}
            onClick={() => updateDrawingStyle(chartKey, selected.id, { lineWidth: w })}
            className={`rounded px-1.5 py-0.5 text-[10px] font-mono-num transition-colors ${
              selected.style.lineWidth === w
                ? 'bg-[#1c1c21] text-white'
                : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
            } disabled:opacity-40`}
          >
            {w}px
          </button>
        ))}
      </div>

      {selected.toolType !== 'text' && !isPosition && (
        <>
          <div className="h-4 w-px bg-[#222227]" />

          {/* Line Style */}
          <select
            aria-label="Line style"
            disabled={isLocked}
            value={selected.style.lineStyle}
            onChange={(e) =>
              updateDrawingStyle(chartKey, selected.id, {
                lineStyle: e.target.value as DrawingLineStyle,
              })
            }
            className="rounded border border-[#242429] bg-black px-1.5 py-0.5 text-[11px] text-[#e5e7eb] focus:border-[#4b4b55] focus:outline-none disabled:opacity-40"
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="dotted">Dotted</option>
          </select>
        </>
      )}

      {selected.toolType === 'text' && (
        <>
          <div className="h-4 w-px bg-[#222227]" />
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setEditingTextDrawingId(selected.id)}
            className="inline-flex items-center gap-1 rounded border border-[#242429] px-1.5 py-0.5 text-[11px] text-[#e5e7eb] hover:bg-[#16161a] disabled:opacity-40"
          >
            <Type className="h-3 w-3" />
            Edit
          </button>
        </>
      )}

      <div className="h-4 w-px bg-[#222227]" />

      {/* Visibility */}
      <button
        type="button"
        onClick={() => toggleDrawingVisibility(chartKey, selected.id)}
        title={selected.visible ? 'Hide drawing' : 'Show drawing'}
        className="rounded p-1 text-[#b2b5be] hover:bg-[#16161a] hover:text-white"
      >
        {selected.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-amber-400" />}
      </button>

      {/* Lock / Unlock */}
      <button
        type="button"
        onClick={() => toggleDrawingLock(chartKey, selected.id)}
        title={selected.locked ? 'Unlock drawing' : 'Lock drawing'}
        className={`rounded p-1 hover:bg-[#16161a] ${
          selected.locked ? 'text-amber-400' : 'text-[#b2b5be] hover:text-white'
        }`}
      >
        {selected.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </button>

      {/* Delete */}
      <button
        type="button"
        disabled={isLocked}
        onClick={() => deleteDrawing(chartKey, selected.id)}
        title={isLocked ? 'Unlock drawing before deleting' : 'Delete drawing (Del)'}
        className="rounded p-1 text-[#b2b5be] hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-35 disabled:cursor-not-allowed"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
