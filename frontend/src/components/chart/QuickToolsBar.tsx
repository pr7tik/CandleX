import { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import type { DrawableToolType } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { useDrawingStore } from '../../stores/useDrawingStore';
import { DRAWABLE_TOOL_META } from '../icons/DrawingIcons';

export function QuickToolsBar() {
  const showQuickToolsBar = useChartStore((s) => s.settings.showQuickToolsBar ?? true);
  const crosshairMode = useChartStore((s) => s.settings.crosshairMode);
  const updateSettings = useChartStore((s) => s.updateSettings);

  const favoriteTools = useDrawingStore((s) => s.favoriteTools);
  const activeTool = useDrawingStore((s) => s.activeTool);
  const setActiveTool = useDrawingStore((s) => s.setActiveTool);
  const reorderFavoriteTool = useDrawingStore((s) => s.reorderFavoriteTool);
  const quickToolsBarPos = useDrawingStore((s) => s.quickToolsBarPos);
  const setQuickToolsBarPos = useDrawingStore((s) => s.setQuickToolsBarPos);

  const barRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef(new Map<DrawableToolType, HTMLButtonElement>());
  const suppressClickRef = useRef(false);

  const [draggingToolId, setDraggingToolId] = useState<DrawableToolType | null>(null);
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(quickToolsBarPos);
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

  const dragBarRef = useRef<{
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
  } | null>(null);

  const dragItemRef = useRef<{
    toolId: DrawableToolType;
    startX: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    setLivePos(quickToolsBarPos);
  }, [quickToolsBarPos]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      // 1. Reposition whole floating Quick Access Bar (left/right/up/down)
      const barDrag = dragBarRef.current;
      const barEl = barRef.current;
      const parentEl = barEl?.parentElement;
      if (barDrag && barEl && parentEl) {
        const parentRect = parentEl.getBoundingClientRect();
        const barRect = barEl.getBoundingClientRect();
        const rightMargin = parentRect.width < 560 ? 8 : 76;
        const maxX = Math.max(8, parentRect.width - barRect.width - rightMargin);
        const maxY = Math.max(8, parentRect.height - barRect.height - 34);

        const nextX = Math.max(8, Math.min(maxX, barDrag.originLeft + (e.clientX - barDrag.startX)));
        const nextY = Math.max(8, Math.min(maxY, barDrag.originTop + (e.clientY - barDrag.startY)));
        setLivePos({ x: nextX, y: nextY });
        return;
      }

      // 2. Drag individual tool left/right inside Quick Access Bar to reorder
      const itemDrag = dragItemRef.current;
      if (!itemDrag) return;

      if (!itemDrag.active) {
        if (Math.abs(e.clientX - itemDrag.startX) < 6) return;
        itemDrag.active = true;
        suppressClickRef.current = true;
        setDraggingToolId(itemDrag.toolId);
      }

      const currentList = useDrawingStore.getState().favoriteTools;
      const currentIdx = currentList.indexOf(itemDrag.toolId);
      if (currentIdx === -1) return;

      if (currentIdx > 0) {
        const prevBtn = buttonRefs.current.get(currentList[currentIdx - 1]);
        if (prevBtn) {
          const prevRect = prevBtn.getBoundingClientRect();
          const prevMid = prevRect.left + prevRect.width / 2;
          if (e.clientX < prevMid) {
            reorderFavoriteTool(currentIdx, currentIdx - 1);
            return;
          }
        }
      }

      if (currentIdx < currentList.length - 1) {
        const nextBtn = buttonRefs.current.get(currentList[currentIdx + 1]);
        if (nextBtn) {
          const nextRect = nextBtn.getBoundingClientRect();
          const nextMid = nextRect.left + nextRect.width / 2;
          if (e.clientX > nextMid) {
            reorderFavoriteTool(currentIdx, currentIdx + 1);
          }
        }
      }
    };

    const onPointerUp = () => {
      if (dragBarRef.current) {
        dragBarRef.current = null;
        const barEl = barRef.current;
        const parentEl = barEl?.parentElement;
        if (barEl && parentEl) {
          const barRect = barEl.getBoundingClientRect();
          const parentRect = parentEl.getBoundingClientRect();
          setQuickToolsBarPos({
            x: Math.round(barRect.left - parentRect.left),
            y: Math.round(barRect.top - parentRect.top),
          });
        }
      }

      if (dragItemRef.current) {
        const wasActive = dragItemRef.current.active;
        dragItemRef.current = null;
        setDraggingToolId(null);
        if (wasActive) {
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [reorderFavoriteTool, setQuickToolsBarPos]);

  if (!showQuickToolsBar || favoriteTools.length === 0) return null;

  const handleGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);

    const barEl = barRef.current;
    const parentEl = barEl?.parentElement;
    if (!barEl || !parentEl) return;

    const barRect = barEl.getBoundingClientRect();
    const parentRect = parentEl.getBoundingClientRect();
    const originLeft = barRect.left - parentRect.left;
    const originTop = barRect.top - parentRect.top;
    setLivePos({ x: originLeft, y: originTop });
    dragBarRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originLeft,
      originTop,
    };
  };

  const handleToolPointerDown = (
    toolId: DrawableToolType,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (e.button !== 0) return;
    suppressClickRef.current = false;
    dragItemRef.current = {
      toolId,
      startX: e.clientX,
      active: false,
    };
  };

  const parentEl = barRef.current?.parentElement;
  const barWidth = barRef.current?.offsetWidth || 180;
  const barHeight = barRef.current?.offsetHeight || 44;
  const clampedLivePos =
    livePos && parentEl
      ? {
          x: Math.max(8, Math.min(Math.max(8, parentEl.clientWidth - barWidth - 8), livePos.x)),
          y: Math.max(8, Math.min(Math.max(8, parentEl.clientHeight - barHeight - 34), livePos.y)),
        }
      : livePos;

  return (
    <div
      ref={barRef}
      data-chart-ui="true"
      data-testid="quick-tools-bar"
      aria-label="Quick Tool Access Bar"
      style={
        clampedLivePos
          ? { left: clampedLivePos.x, top: clampedLivePos.y }
          : isMobile
            ? { left: 8, bottom: 68 }
            : { right: 92, top: 64 }
      }
      className="absolute z-20 flex max-w-[calc(100%-16px)] items-center gap-0.5 rounded-lg border border-[#242429] bg-[#0b0b0d]/95 px-1.5 py-1 text-[#d1d4dc] shadow-2xl backdrop-blur-md select-none"
    >
      <div
        role="button"
        tabIndex={0}
        onPointerDown={handleGripPointerDown}
        data-testid="quick-tools-drag-handle"
        title="Drag to move Quick Tool Access Bar"
        aria-label="Drag Quick Tool Access Bar"
        className="touch-none cursor-grab active:cursor-grabbing rounded px-0.5 py-1 text-[#787b86] hover:bg-[#1a1a1f] hover:text-white"
      >
        <GripVertical className="h-4 w-4" />
      </div>

      <div className="mx-0.5 h-4 w-px bg-[#222227]" />

      {favoriteTools.map((toolId) => {
        const meta = DRAWABLE_TOOL_META[toolId];
        if (!meta) return null;
        const { Icon, label } = meta;
        const isActive = activeTool === toolId;
        const isDragging = draggingToolId === toolId;
        return (
          <button
            key={toolId}
            ref={(el) => {
              if (el) {
                buttonRefs.current.set(toolId, el);
              } else {
                buttonRefs.current.delete(toolId);
              }
            }}
            type="button"
            data-testid={`quick-tool-${toolId}`}
            title={`${label} (drag left/right to reorder)`}
            aria-label={label}
            onPointerDown={(e) => handleToolPointerDown(toolId, e)}
            onClick={() => {
              if (suppressClickRef.current) return;
              setActiveTool(toolId);
              if (crosshairMode === 'hidden') {
                updateSettings({ crosshairMode: 'normal' });
              }
            }}
            className={`flex h-8 w-8 items-center justify-center rounded transition-all ${
              isDragging
                ? 'cursor-grabbing scale-105 bg-[#232329] text-white ring-1 ring-white/40 shadow'
                : isActive
                  ? 'bg-[#1c1c21] text-white'
                  : 'text-[#d1d4dc] hover:bg-[#16161a] hover:text-white'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
          </button>
        );
      })}
    </div>
  );
}

