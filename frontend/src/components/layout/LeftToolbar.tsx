import { useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react';
import {
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Layers2,
  Lock,
  Maximize2,
  Minimize2,
  MousePointer,
  Pencil,
  Redo2,
  Star,
  Trash2,
  Undo2,
  Unlock,
} from 'lucide-react';
import type { DrawableToolType, DrawingObject, DrawingToolType } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import {
  getDrawingChartKey,
  useDrawingStore,
  type CursorVariant,
  type MagnetIntensity,
} from '../../stores/useDrawingStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { useFullscreen } from '../../utils/fullscreen';
import {
  CrossCursorIcon,
  DRAWABLE_TOOL_META,
  MeasureIcon,
} from '../icons/DrawingIcons';

const EMPTY_DRAWINGS: DrawingObject[] = [];
const EMPTY_HISTORY: DrawingObject[][] = [];

type ToolIconComponent = ComponentType<SVGProps<SVGSVGElement>>;

const CURSOR_OPTIONS: Array<{
  id: CursorVariant;
  label: string;
  Icon: ToolIconComponent;
}> = [
  { id: 'crosshair', label: 'Cross', Icon: CrossCursorIcon },
  { id: 'cursor', label: 'Select', Icon: MousePointer },
];

interface ToolGroupSection {
  header?: string;
  tools: DrawableToolType[];
}

interface ToolGroupConfig {
  id: string;
  label: string;
  defaultTool: DrawableToolType;
  sections: ToolGroupSection[];
}

const DRAWING_TOOL_GROUPS: ToolGroupConfig[] = [
  {
    id: 'lines',
    label: 'Lines',
    defaultTool: 'trendline',
    sections: [
      {
        header: 'LINES',
        tools: [
          'trendline',
          'horizontal_line',
          'horizontal_ray',
          'vertical_line',
          'ray',
          'extended_line',
          'info_line',
          'trend_angle',
          'crossline',
        ],
      },
      {
        header: 'CHANNELS',
        tools: ['parallel_channel', 'regression_trend'],
      },
    ],
  },
  {
    id: 'fibs',
    label: 'Fib Tools',
    defaultTool: 'fib_retracement',
    sections: [
      {
        header: 'FIBONACCI',
        tools: ['fib_retracement', 'fib_extension'],
      },
    ],
  },
  {
    id: 'shapes',
    label: 'Brushes, Arrows & Shapes',
    defaultTool: 'brush',
    sections: [
      {
        header: 'SHAPES',
        tools: [
          'rectangle',
          'path',
          'circle',
          'ellipse',
          'triangle',
          'rotated_rectangle',
          'polyline',
          'arc',
          'curve',
          'double_curve',
        ],
      },
      {
        header: 'BRUSHES',
        tools: ['brush', 'highlighter'],
      },
      {
        header: 'ARROWS',
        tools: ['arrow', 'arrow_marker', 'arrow_mark_up', 'arrow_mark_down'],
      },
    ],
  },
  {
    id: 'positions',
    label: 'Positions',
    defaultTool: 'long_position',
    sections: [
      {
        header: 'PROJECTION',
        tools: ['long_position', 'short_position'],
      },
    ],
  },
  {
    id: 'annotations',
    label: 'Annotations',
    defaultTool: 'text',
    sections: [
      {
        header: 'ANNOTATION',
        tools: ['text'],
      },
    ],
  },
];

function MagnetIntensityIcon({
  intensity,
  className = 'h-6 w-6',
}: {
  intensity: MagnetIntensity;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 15.5V9.8a6 6 0 0 1 12 0v5.7" />
      <path d="M9.6 15.5V10.1a2.4 2.4 0 0 1 4.8 0v5.4" />
      <path d="M6 15.5h3.6v-2.8H6v2.8Z" />
      <path d="M14.4 15.5H18v-2.8h-3.6v2.8Z" />
      {intensity === 'medium' && (
        <>
          <path d="M6.8 18.7c1 .6 1.8.6 2.8 0" strokeWidth={1.5} />
          <path d="M14.4 18.7c1 .6 1.8.6 2.8 0" strokeWidth={1.5} />
        </>
      )}
      {intensity === 'strong' && (
        <>
          <path d="M8.1 17.6 6.6 19.7l1.7.5-1.1 2" strokeWidth={1.5} />
          <path d="M15.9 17.6 17.4 19.7l-1.7.5 1.1 2" strokeWidth={1.5} />
        </>
      )}
    </svg>
  );
}

const MAGNET_INTENSITY_OPTIONS: Array<{
  id: MagnetIntensity;
  label: string;
  description: string;
}> = [
  { id: 'weak', label: 'Weak magnet', description: 'Snaps close (14px)' },
  { id: 'medium', label: 'Medium magnet', description: 'Balanced snap (42px)' },
  { id: 'strong', label: 'Strong magnet', description: 'Always locks OHLC' },
];

type OpenMenuKind =
  | { kind: 'cursor'; top: number; left: number }
  | { kind: 'magnet'; top: number; left: number }
  | { kind: 'group'; groupId: string; top: number; left: number }
  | { kind: 'dustbin'; top: number; left: number };

export function LeftToolbar() {
  const leftSidebarOpen = useChartStore((s) => s.leftSidebarOpen);
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const updateSettings = useChartStore((s) => s.updateSettings);
  const crosshairMode = useChartStore((s) => s.settings.crosshairMode);
  const showQuickToolsBar = useChartStore((s) => s.settings.showQuickToolsBar ?? true);
  const { isFullscreen, toggleFullscreen: handleToggleFullscreen } = useFullscreen();
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  const chartKey = getDrawingChartKey(instrumentId, timeframe);
  const activeTool = useDrawingStore((s) => s.activeTool);
  const cursorVariant = useDrawingStore((s) => s.cursorVariant);
  const favoriteTools = useDrawingStore((s) => s.favoriteTools);
  const setActiveTool = useDrawingStore((s) => s.setActiveTool);
  const setCursorVariant = useDrawingStore((s) => s.setCursorVariant);
  const toggleFavoriteTool = useDrawingStore((s) => s.toggleFavoriteTool);

  useEffect(() => {
    if (isMobile) return;
    const onShortcut = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (e.shiftKey && k === 'r') {
        e.preventDefault();
        setGroupSelection((prev) => ({ ...prev, shapes: 'rectangle' }));
        setActiveTool('rectangle');
        setOpenMenu(null);
      } else if (!e.shiftKey) {
        const lineShortcutMap: Record<string, DrawableToolType> = {
          t: 'trendline',
          h: 'horizontal_line',
          j: 'horizontal_ray',
          v: 'vertical_line',
          c: 'crossline',
        };
        const matched = lineShortcutMap[k];
        if (matched) {
          e.preventDefault();
          setGroupSelection((prev) => ({ ...prev, lines: matched }));
          setActiveTool(matched);
          setOpenMenu(null);
        }
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [isMobile, setActiveTool]);

  const drawings = useDrawingStore((s) => s.drawingsByChartKey[chartKey]) ?? EMPTY_DRAWINGS;
  const undoStack = useDrawingStore((s) => s.undoStackByChartKey[chartKey]) ?? EMPTY_HISTORY;
  const redoStack = useDrawingStore((s) => s.redoStackByChartKey[chartKey]) ?? EMPTY_HISTORY;
  const hideAllDrawings = useDrawingStore((s) => s.hideAllDrawings);
  const lockAllDrawings = useDrawingStore((s) => s.lockAllDrawings);
  const objectsPanelOpen = useDrawingStore((s) => s.objectsPanelOpen);
  const toggleHideAllDrawings = useDrawingStore((s) => s.toggleHideAllDrawings);
  const toggleLockAllDrawings = useDrawingStore((s) => s.toggleLockAllDrawings);
  const setObjectsPanelOpen = useDrawingStore((s) => s.setObjectsPanelOpen);
  const clearChartDrawings = useDrawingStore((s) => s.clearChartDrawings);
  const alwaysRemoveLockedDrawings = useDrawingStore((s) => s.alwaysRemoveLockedDrawings);
  const toggleAlwaysRemoveLockedDrawings = useDrawingStore((s) => s.toggleAlwaysRemoveLockedDrawings);
  const undo = useDrawingStore((s) => s.undo);
  const redo = useDrawingStore((s) => s.redo);
  const magnetEnabled = useDrawingStore((s) => s.magnetEnabled);
  const magnetIntensity = useDrawingStore((s) => s.magnetIntensity);
  const toggleMagnet = useDrawingStore((s) => s.toggleMagnet);
  const setMagnetMode = useDrawingStore((s) => s.setMagnetMode);

  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const clearAllActiveIndicators = useIndicatorStore((s) => s.clearAllActiveIndicators);

  const [groupSelection, setGroupSelection] = useState<Record<string, DrawableToolType>>(() => {
    const init: Record<string, DrawableToolType> = {};
    for (const grp of DRAWING_TOOL_GROUPS) {
      init[grp.id] = grp.defaultTool;
    }
    return init;
  });

  const [openMenu, setOpenMenu] = useState<OpenMenuKind | null>(null);
  const [measureTooltipPos, setMeasureTooltipPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const activePopoverRef = useRef<HTMLDivElement | null>(null);
  const toolbarContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => {
      setIsMobile(mq.matches);
      if (mq.matches) {
        setOpenMenu(null);
        setMeasureTooltipPos(null);
        setObjectsPanelOpen(false);
      }
    };
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setObjectsPanelOpen]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        activePopoverRef.current?.contains(target) ||
        (target as HTMLElement | null)?.closest('[data-flyout-trigger="true"]')
      ) {
        return;
      }
      setOpenMenu(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  // Keep group icon synced when activeTool changes (e.g. from QuickToolsBar)
  useEffect(() => {
    if (activeTool === 'crosshair' || activeTool === 'cursor' || activeTool === 'measure') return;
    const matchGroup = DRAWING_TOOL_GROUPS.find((grp) =>
      grp.sections.some((sec) => sec.tools.includes(activeTool)),
    );
    if (!matchGroup) return;
    setGroupSelection((prev) =>
      prev[matchGroup.id] === activeTool
        ? prev
        : { ...prev, [matchGroup.id]: activeTool },
    );
  }, [activeTool]);

  if (!leftSidebarOpen || isMobile) return null;

  const handleSelectCursor = (variant: CursorVariant) => {
    setCursorVariant(variant);
    if (variant === 'cursor') {
      updateSettings({ crosshairMode: 'hidden' });
    } else if (crosshairMode === 'hidden') {
      updateSettings({ crosshairMode: 'normal' });
    }
  };

  const handleSelectTool = (tool: DrawingToolType) => {
    setActiveTool(tool);
    if (tool === 'cursor') {
      updateSettings({ crosshairMode: 'hidden' });
    } else if (crosshairMode === 'hidden') {
      updateSettings({ crosshairMode: 'normal' });
    }
  };

  const computeMenuCoords = (el: HTMLElement | null, estimatedHeight: number) => {
    const rect = el?.getBoundingClientRect();
    if (!rect) return { top: 60, left: 48 };
    return {
      top: Math.max(44, Math.min(window.innerHeight - estimatedHeight - 16, rect.top)),
      left: rect.right + 6,
    };
  };

  const isCursorActive = activeTool === 'crosshair' || activeTool === 'cursor';
  const ActiveCursorIcon = cursorVariant === 'cursor' ? MousePointer : CrossCursorIcon;

  const activeGroupConfig =
    openMenu?.kind === 'group'
      ? DRAWING_TOOL_GROUPS.find((g) => g.id === openMenu.groupId) ?? null
      : null;

  const removableDrawingsCount = alwaysRemoveLockedDrawings
    ? drawings.length
    : drawings.filter((d) => !d.locked).length;
  const indicatorsCount = activeIndicators.length;
  const drawingsWord = removableDrawingsCount === 1 ? 'drawing' : 'drawings';
  const indicatorsWord = indicatorsCount === 1 ? 'indicator' : 'indicators';

  return (
    <aside
      aria-label="Charting & Drawing Tools"
      className="hidden sm:flex sm:w-12 shrink-0 border-r border-white/25 bg-black py-1.5 flex-col items-center justify-between overflow-y-auto"
    >
      <div ref={toolbarContainerRef} className="flex w-full flex-col items-center gap-1">
        {/* Combined Cursors Button ("Cross" default + "Select" slide-right menu) */}
        <div className="group relative flex w-full items-center justify-center px-1">
          <button
            type="button"
            onClick={() => handleSelectCursor(cursorVariant)}
            onContextMenu={(e) => {
              e.preventDefault();
              const coords = computeMenuCoords(e.currentTarget.parentElement, 110);
              setOpenMenu({ kind: 'cursor', ...coords });
            }}
            title="Cursors"
            aria-label="Cursors"
            data-testid={`tool-${cursorVariant}`}
            className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
              isCursorActive
                ? 'bg-[#222228] text-white'
                : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
            }`}
          >
            <ActiveCursorIcon className="h-[22px] w-[22px]" />
          </button>

          <button
            type="button"
            data-flyout-trigger="true"
            data-testid="cursors-menu-trigger"
            onClick={(e) => {
              const coords = computeMenuCoords(e.currentTarget.parentElement, 110);
              setOpenMenu((prev) =>
                prev?.kind === 'cursor' ? null : { kind: 'cursor', ...coords },
              );
            }}
            title="Cursors"
            aria-label="Cursors menu"
            className={`absolute right-0 top-1/2 -translate-y-1/2 flex h-8 w-3 items-center justify-center rounded-l text-[#a3a6b0] transition-opacity hover:bg-[#222228] hover:text-white ${
              openMenu?.kind === 'cursor'
                ? 'opacity-100 text-white'
                : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        <div className="my-0.5 h-px w-8 bg-[#1c1c1f]" />

        {/* Drawing Tool Groups with Flyouts & Favorite Star Toggles */}
        {DRAWING_TOOL_GROUPS.map((group) => {
          const displayedTool = groupSelection[group.id] ?? group.defaultTool;
          const displayedMeta = DRAWABLE_TOOL_META[displayedTool];
          const DisplayedIcon = displayedMeta.Icon;
          const allGroupTools = group.sections.flatMap((s) => s.tools);
          const groupHasActiveTool = allGroupTools.some((t) => t === activeTool);
          const isGroupMenuOpen =
            openMenu?.kind === 'group' && openMenu.groupId === group.id;
          const estHeight =
            group.sections.length * 24 + allGroupTools.length * 36 + 16;

          return (
            <div
              key={group.id}
              className="group relative flex w-full items-center justify-center px-1"
            >
              <button
                type="button"
                onClick={() => handleSelectTool(displayedTool)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const coords = computeMenuCoords(e.currentTarget.parentElement, estHeight);
                  setOpenMenu({ kind: 'group', groupId: group.id, ...coords });
                }}
                title={displayedMeta.label}
                aria-label={displayedMeta.label}
                data-testid={`tool-${displayedTool}`}
                className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                  groupHasActiveTool
                    ? 'bg-[#222228] text-white'
                    : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
                }`}
              >
                <DisplayedIcon className="h-[22px] w-[22px]" />
              </button>

              <button
                type="button"
                data-flyout-trigger="true"
                data-testid={`group-menu-trigger-${group.id}`}
                onClick={(e) => {
                  const coords = computeMenuCoords(e.currentTarget.parentElement, estHeight);
                  setOpenMenu((prev) =>
                    prev?.kind === 'group' && prev.groupId === group.id
                      ? null
                      : { kind: 'group', groupId: group.id, ...coords },
                  );
                }}
                title={`${group.label} & Favorites`}
                aria-label={`${group.label} options`}
                className={`absolute right-0 top-1/2 -translate-y-1/2 flex h-8 w-3 items-center justify-center rounded-l text-[#a3a6b0] transition-opacity hover:bg-[#222228] hover:text-white ${
                  isGroupMenuOpen
                    ? 'opacity-100 text-white'
                    : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <div className="my-0.5 h-px w-8 bg-[#1c1c1f]" />

        {/* Measure (Ruler) Tool */}
        <div className="relative flex w-full items-center justify-center px-1">
          <button
            type="button"
            data-testid="tool-measure"
            onClick={() => handleSelectTool('measure')}
            onMouseEnter={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setMeasureTooltipPos({
                top: rect.top + rect.height / 2,
                left: rect.right + 10,
              });
            }}
            onMouseLeave={() => setMeasureTooltipPos(null)}
            aria-label="Measure (Shift + Click on the chart)"
            className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
              activeTool === 'measure'
                ? 'bg-[#222228] text-white'
                : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
            }`}
          >
            <MeasureIcon className="h-[22px] w-[22px]" />
          </button>
        </div>

        <div className="my-0.5 h-px w-8 bg-[#1c1c1f]" />

        {/* Magnet Mode Toggle + 3-Intensity Flyout */}
        <div className="group relative flex w-full items-center justify-center px-1">
          <button
            type="button"
            data-testid="magnet-toggle-btn"
            onClick={toggleMagnet}
            onContextMenu={(e) => {
              e.preventDefault();
              const coords = computeMenuCoords(e.currentTarget.parentElement, 175);
              setOpenMenu({ kind: 'magnet', ...coords });
            }}
            title={`Magnet Mode (${magnetEnabled ? `${magnetIntensity.toUpperCase()} ON` : 'OFF'}) — Snap crosshair & drawings to OHLC`}
            aria-label="Toggle OHLC Magnet Mode"
            className={`relative flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
              magnetEnabled
                ? 'bg-[#222228] text-white'
                : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
            }`}
          >
            <MagnetIntensityIcon intensity={magnetIntensity} className="h-[22px] w-[22px]" />
            {magnetEnabled && (
              <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-sky-400" />
            )}
          </button>

          <button
            type="button"
            data-flyout-trigger="true"
            data-testid="magnet-menu-trigger"
            onClick={(e) => {
              const coords = computeMenuCoords(e.currentTarget.parentElement, 175);
              setOpenMenu((prev) =>
                prev?.kind === 'magnet' ? null : { kind: 'magnet', ...coords },
              );
            }}
            title="Select Magnet Intensity (Weak / Medium / Strong)"
            aria-label="Magnet intensity options"
            className={`absolute right-0 top-1/2 -translate-y-1/2 flex h-8 w-3 items-center justify-center rounded-l text-[#a3a6b0] transition-opacity hover:bg-[#222228] hover:text-white ${
              openMenu?.kind === 'magnet'
                ? 'opacity-100 text-white'
                : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        <div className="my-0.5 h-px w-8 bg-[#1c1c1f]" />

        {/* Undo / Redo */}
        <button
          type="button"
          disabled={undoStack.length === 0}
          onClick={() => undo(chartKey)}
          title="Undo Drawing (Ctrl+Z)"
          aria-label="Undo drawing"
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#a3a6b0] hover:bg-[#18181d] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Undo2 className="h-[22px] w-[22px]" />
        </button>

        <button
          type="button"
          disabled={redoStack.length === 0}
          onClick={() => redo(chartKey)}
          title="Redo Drawing (Ctrl+Y)"
          aria-label="Redo drawing"
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#a3a6b0] hover:bg-[#18181d] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Redo2 className="h-[22px] w-[22px]" />
        </button>

        {/* Pencil (Freehand Draw) Tool */}
        <button
          type="button"
          data-testid="tool-pencil"
          onClick={() => {
            if (activeTool === 'brush') {
              handleSelectCursor(cursorVariant);
            } else {
              handleSelectTool('brush');
            }
          }}
          aria-pressed={activeTool === 'brush'}
          title={
            activeTool === 'brush'
              ? 'Pencil Tool: ON — Drag on chart to draw (Esc or click to exit)'
              : 'Pencil Tool — Freehand draw on chart'
          }
          aria-label="Pencil drawing tool"
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            activeTool === 'brush'
              ? 'bg-[#222228] text-sky-400'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          <Pencil className="h-[20px] w-[20px]" />
        </button>

        {/* Lock/Unlock All Drawings */}
        <button
          type="button"
          onClick={toggleLockAllDrawings}
          aria-pressed={lockAllDrawings}
          title={lockAllDrawings ? 'Unlock All Drawings' : 'Lock All Drawings'}
          aria-label="Lock all drawings"
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            lockAllDrawings
              ? 'bg-amber-500/15 text-amber-400'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          {lockAllDrawings ? <Lock className="h-[20px] w-[20px]" /> : <Unlock className="h-[20px] w-[20px]" />}
        </button>

        {/* Hide/Show All Drawings */}
        <button
          type="button"
          onClick={toggleHideAllDrawings}
          title={hideAllDrawings ? 'Show All Drawings' : 'Hide All Drawings'}
          aria-label="Toggle all drawings visibility"
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            hideAllDrawings
              ? 'bg-amber-500/15 text-amber-400'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          {hideAllDrawings ? <EyeOff className="h-[22px] w-[22px]" /> : <Eye className="h-[22px] w-[22px]" />}
        </button>

        {/* Drawings Object List */}
        <button
          type="button"
          onClick={() => setObjectsPanelOpen(!objectsPanelOpen)}
          title={`Manage Drawings (${drawings.length})`}
          aria-label="Manage drawings list"
          className={`relative flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            objectsPanelOpen
              ? 'bg-[#222228] text-white'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          <Layers2 className="h-[22px] w-[22px]" />
          {drawings.length > 0 && (
            <span className="absolute top-0.5 right-0.5 rounded-full bg-[#2e2e36] px-1 text-[9px] font-bold leading-tight text-white">
              {drawings.length}
            </span>
          )}
        </button>

        {/* Dustbin / Remove Drawings & Indicators */}
        <button
          type="button"
          data-flyout-trigger="true"
          data-testid="dustbin-btn"
          onClick={(e) => {
            const coords = computeMenuCoords(e.currentTarget, 195);
            setOpenMenu((prev) =>
              prev?.kind === 'dustbin' ? null : { kind: 'dustbin', ...coords },
            );
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            const coords = computeMenuCoords(e.currentTarget, 195);
            setOpenMenu({ kind: 'dustbin', ...coords });
          }}
          title="Remove Drawings & Indicators"
          aria-label="Remove drawings and indicators"
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            openMenu?.kind === 'dustbin'
              ? 'bg-[#222228] text-white'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          <Trash2 className="h-[22px] w-[22px]" />
        </button>
      </div>

      {/* Bottom-most Star Toggle for Quick Access Toolbar */}
      <div className="mt-2 flex w-full shrink-0 flex-col items-center gap-1 pt-1">
        <div className="mb-0.5 h-px w-7 bg-[#1c1c1f]" />
        <button
          type="button"
          data-testid="toggle-quick-tools-star-btn"
          onClick={() => updateSettings({ showQuickToolsBar: !showQuickToolsBar })}
          title="Show Quick Access Toolbar"
          aria-label="Show Quick Access Toolbar"
          aria-pressed={showQuickToolsBar}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            showQuickToolsBar
              ? 'bg-[#222228] text-white hover:bg-[#2a2a32]'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          <Star
            className="h-[22px] w-[22px]"
            fill={showQuickToolsBar ? 'currentColor' : 'none'}
          />
        </button>

        <button
          type="button"
          data-testid="toggle-fullscreen-btn"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          aria-label={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          aria-pressed={isFullscreen}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            isFullscreen
              ? 'bg-[#222228] text-white hover:bg-[#2a2a32]'
              : 'text-[#a3a6b0] hover:bg-[#18181d] hover:text-white'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className="h-[20px] w-[20px]" />
          ) : (
            <Maximize2 className="h-[20px] w-[20px]" />
          )}
        </button>
      </div>

      {/* Cursors Popover */}
      {openMenu?.kind === 'cursor' && (
        <div
          key="menu-cursor"
          ref={activePopoverRef}
          data-testid="cursors-menu"
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-40 rounded-lg border border-[#242429] bg-[#0b0b0d] py-1.5 text-xs text-[#d1d4dc] shadow-2xl animate-slide-right"
        >
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#63666f]">
            Cursors
          </div>
          {CURSOR_OPTIONS.map(({ id, label, Icon }) => {
            const selected = cursorVariant === id && isCursorActive;
            return (
              <button
                key={id}
                type="button"
                data-testid={`cursor-option-${id}`}
                onClick={() => {
                  handleSelectCursor(id);
                  setOpenMenu(null);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left transition-colors ${
                  selected
                    ? 'bg-[#1c1c21] text-white font-medium'
                    : 'text-[#b2b5be] hover:bg-[#16161a] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {selected && <Check className="h-3.5 w-3.5 text-white" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Drawing Tool Group Popover with Favorite Star Toggles */}
      {openMenu?.kind === 'group' && activeGroupConfig && (
        <div
          key={`menu-group-${activeGroupConfig.id}`}
          ref={activePopoverRef}
          data-testid={`tool-group-menu-${activeGroupConfig.id}`}
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-64 max-h-[min(78vh,560px)] overflow-y-auto rounded-lg border border-[#242429] bg-[#0b0b0d] py-1.5 text-xs text-[#d1d4dc] shadow-2xl animate-slide-right"
        >
          {activeGroupConfig.sections.map((section, sIdx) => (
            <div key={section.header ?? sIdx}>
              {sIdx > 0 && <div className="my-1 h-px bg-[#1c1c1f]" />}
              {section.header && (
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#63666f]">
                  {section.header}
                </div>
              )}
              {section.tools.map((toolId) => {
                const meta = DRAWABLE_TOOL_META[toolId];
                const { Icon, label, shortcut } = meta;
                const isActive = activeTool === toolId;
                const isFav = favoriteTools.includes(toolId);

                return (
                  <div
                    key={toolId}
                    className={`group flex items-center justify-between px-2 py-1 transition-colors ${
                      isActive
                        ? 'bg-[#1c1c21] text-white font-medium'
                        : 'text-[#b2b5be] hover:bg-[#16161a] hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`menu-tool-${toolId}`}
                      onClick={() => {
                        setGroupSelection((prev) => ({
                          ...prev,
                          [activeGroupConfig.id]: toolId,
                        }));
                        handleSelectTool(toolId);
                        setOpenMenu(null);
                      }}
                      className="flex flex-1 min-w-0 items-center justify-between gap-2 px-1 py-1 text-left"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {shortcut && (
                        <span className="shrink-0 text-[10px] font-medium text-[#63666f]">
                          {shortcut}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`favorite-toggle-${toolId}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavoriteTool(toolId);
                      }}
                      title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                      aria-label={isFav ? `Remove ${label} from favorites` : `Add ${label} to favorites`}
                      className={`rounded p-1 transition-all ${
                        isFav
                          ? 'text-amber-300 opacity-100 hover:bg-[#232329]'
                          : 'text-[#63666f] opacity-35 group-hover:opacity-100 hover:bg-[#232329] hover:text-amber-200'
                      }`}
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        fill={isFav ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Magnet Intensity Popover */}
      {openMenu?.kind === 'magnet' && (
        <div
          key="menu-magnet"
          ref={activePopoverRef}
          data-testid="magnet-intensity-menu"
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-52 rounded-lg border border-[#242429] bg-[#0b0b0d] py-1.5 text-xs text-[#d1d4dc] shadow-2xl animate-slide-right"
        >
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#63666f]">
            OHLC Magnet Intensity
          </div>
          {MAGNET_INTENSITY_OPTIONS.map((option) => {
            const isSelected = magnetEnabled && magnetIntensity === option.id;
            return (
              <button
                key={option.id}
                type="button"
                data-testid={`magnet-option-${option.id}`}
                onClick={() => {
                  setMagnetMode(true, option.id);
                  setOpenMenu(null);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-[#1c1c21] text-white font-medium'
                    : 'text-[#b2b5be] hover:bg-[#16161a] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <MagnetIntensityIcon intensity={option.id} className="h-4 w-4 shrink-0" />
                  <span>{option.label}</span>
                </span>
                <span className="flex items-center gap-1.5 text-[10px] text-[#787b86]">
                  <span>{option.description.split(' ')[0]}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-white" />}
                </span>
              </button>
            );
          })}
          <div className="my-1 h-px bg-[#1c1c1f]" />
          <button
            type="button"
            data-testid="magnet-option-off"
            onClick={() => {
              setMagnetMode(false);
              setOpenMenu(null);
            }}
            className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] transition-colors ${
              !magnetEnabled
                ? 'bg-[#1c1c21] text-white font-medium'
                : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
            }`}
          >
            <span>Magnet Off (Free Cursor)</span>
            {!magnetEnabled && <Check className="h-3 w-3 text-[#b2b5be]" />}
          </button>
        </div>
      )}

      {/* Dustbin / Remove Drawings & Indicators Flyout */}
      {openMenu?.kind === 'dustbin' && (
        <div
          key="menu-dustbin"
          ref={activePopoverRef}
          data-testid="dustbin-menu"
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-64 rounded-lg border border-[#26262b] bg-[#121214] py-1.5 text-[13px] text-[#d1d4dc] shadow-2xl animate-slide-right"
        >
          <button
            type="button"
            data-testid="dustbin-remove-drawings"
            disabled={removableDrawingsCount === 0}
            onClick={() => {
              clearChartDrawings(chartKey, alwaysRemoveLockedDrawings);
              setOpenMenu(null);
            }}
            className="flex w-full items-center justify-between px-3.5 py-2 text-left transition-colors hover:bg-[#242429] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <span>
              Remove {removableDrawingsCount} {drawingsWord}
            </span>
          </button>

          <button
            type="button"
            data-testid="dustbin-remove-indicators"
            disabled={indicatorsCount === 0}
            onClick={() => {
              clearAllActiveIndicators();
              setOpenMenu(null);
            }}
            className="flex w-full items-center justify-between px-3.5 py-2 text-left transition-colors hover:bg-[#242429] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <span>
              Remove {indicatorsCount} {indicatorsWord}
            </span>
          </button>

          <button
            type="button"
            data-testid="dustbin-remove-both"
            disabled={removableDrawingsCount === 0 && indicatorsCount === 0}
            onClick={() => {
              if (removableDrawingsCount > 0) {
                clearChartDrawings(chartKey, alwaysRemoveLockedDrawings);
              }
              if (indicatorsCount > 0) {
                clearAllActiveIndicators();
              }
              setOpenMenu(null);
            }}
            className="flex w-full items-center justify-between px-3.5 py-2 text-left transition-colors hover:bg-[#242429] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <span>
              Remove {removableDrawingsCount} {drawingsWord} &amp; {indicatorsCount} {indicatorsWord}
            </span>
          </button>

          <div className="my-1.5 h-px bg-[#26262b]" />

          <button
            type="button"
            role="switch"
            aria-checked={alwaysRemoveLockedDrawings}
            data-testid="dustbin-always-remove-locked-toggle"
            onClick={toggleAlwaysRemoveLockedDrawings}
            className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors hover:bg-[#242429] hover:text-white"
          >
            <span>Always remove locked drawings</span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                alwaysRemoveLockedDrawings ? 'bg-[#e5e7eb]' : 'bg-[#3f3f46]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                  alwaysRemoveLockedDrawings
                    ? 'translate-x-4.5 bg-black'
                    : 'translate-x-1 bg-[#18181b]'
                }`}
              />
            </span>
          </button>
        </div>
      )}
      {/* Measure Hover Tooltip ("Measure | Shift + Click on the chart") */}
      {measureTooltipPos && (
        <div
          role="tooltip"
          style={{
            top: measureTooltipPos.top,
            left: measureTooltipPos.left,
          }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 flex items-center gap-2 rounded-md border border-[#323238] bg-[#222226] px-3 py-1.5 text-xs text-white shadow-2xl whitespace-nowrap"
        >
          <span className="font-medium">Measure</span>
          <span className="h-3.5 w-px bg-[#3f3f46]" />
          <span className="flex items-center gap-1.5 text-[#d1d4dc]">
            <kbd className="rounded border border-[#4b4b55] bg-[#36363c] px-1.5 py-0.5 text-[11px] font-semibold text-white">
              Shift
            </kbd>
            <span>+ Click on the chart</span>
          </span>
        </div>
      )}
    </aside>
  );
}
