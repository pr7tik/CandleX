import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Eye,
  EyeOff,
  Layers2,
  Lock,
  MoreVertical,
  Search,
  Star,
  Trash2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DrawableToolType, DrawingObject } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import {
  getDrawingChartKey,
  useDrawingStore,
  type MagnetIntensity,
} from '../../stores/useDrawingStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { DRAWABLE_TOOL_META, MeasureIcon } from '../icons/DrawingIcons';

const EMPTY_DRAWINGS: DrawingObject[] = [];

type SheetCategoryId =
  | 'favorites'
  | 'tools'
  | 'trend'
  | 'fib'
  | 'shapes'
  | 'forecasting'
  | 'annotation';

interface ToolCategoryDefinition {
  id: Exclude<SheetCategoryId, 'favorites' | 'tools'>;
  tabLabel: string;
  sectionHeader: string;
  tools: DrawableToolType[];
}

const TOOL_CATEGORIES: readonly ToolCategoryDefinition[] = [
  {
    id: 'trend',
    tabLabel: 'Trend tools',
    sectionHeader: 'TREND TOOLS',
    tools: [
      'trendline',
      'ray',
      'info_line',
      'extended_line',
      'trend_angle',
      'horizontal_line',
      'horizontal_ray',
      'vertical_line',
      'crossline',
      'parallel_channel',
      'regression_trend',
    ],
  },
  {
    id: 'fib',
    tabLabel: 'Gann and Fibonacci',
    sectionHeader: 'GANN AND FIBONACCI',
    tools: ['fib_retracement', 'fib_extension'],
  },
  {
    id: 'forecasting',
    tabLabel: 'Forecasting and measurement',
    sectionHeader: 'FORECASTING AND MEASUREMENT',
    tools: ['long_position', 'short_position'],
  },
  {
    id: 'shapes',
    tabLabel: 'Geometric shapes',
    sectionHeader: 'GEOMETRIC SHAPES',
    tools: [
      'path',
      'ellipse',
      'rectangle',
      'circle',
      'triangle',
      'rotated_rectangle',
      'polyline',
      'arc',
      'curve',
      'double_curve',
      'brush',
      'highlighter',
      'arrow',
      'arrow_marker',
      'arrow_mark_up',
      'arrow_mark_down',
    ],
  },
  {
    id: 'annotation',
    tabLabel: 'Annotation',
    sectionHeader: 'ANNOTATION',
    tools: ['text'],
  },
];

const SHEET_TABS: ReadonlyArray<{ id: SheetCategoryId; label: string }> = [
  { id: 'favorites', label: 'Favorites' },
  { id: 'tools', label: 'Tools' },
  ...TOOL_CATEGORIES.map((c) => ({ id: c.id, label: c.tabLabel })),
];

const MAGNET_LABELS: Record<MagnetIntensity, string> = {
  weak: 'Weak magnet',
  medium: 'Medium magnet',
  strong: 'Strong magnet',
};

function KeepDrawingIcon({ className = 'h-6 w-6' }: { className?: string }) {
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
      <path d="M13.5 4.2a1.8 1.8 0 0 1 2.5 2.5L7.8 15l-3.3.8.8-3.3 8.2-8.3Z" />
      <rect x="14" y="14.5" width="6.5" height="5" rx="1.2" />
      <path d="M15.6 14.5v-1.3a1.65 1.65 0 0 1 3.3 0v1.3" />
    </svg>
  );
}

function PenStarIcon({ className = 'h-5 w-5' }: { className?: string }) {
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
      <path d="M13.8 3.8a1.9 1.9 0 0 1 2.7 2.7l-8.5 8.5-3.5.8.8-3.5 8.5-8.5Z" />
      <path d="m17.5 13.8.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.4 2.1-.3.9-1.9Z" />
    </svg>
  );
}

function HorseshoeMagnetIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 16V10a6 6 0 0 1 12 0v6" />
      <path d="M9.5 16v-5.8a2.5 2.5 0 0 1 5 0V16" />
      <path d="M6 16h3.5v-2.8H6V16Z" />
      <path d="M14.5 16H18v-2.8h-3.5V16Z" />
    </svg>
  );
}

interface MobileDrawingsSheetProps {
  open: boolean;
  onClose: () => void;
}

export function MobileDrawingsSheet({ open, onClose }: MobileDrawingsSheetProps) {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const crosshairMode = useChartStore((s) => s.settings.crosshairMode);
  const showQuickToolsBar = useChartStore((s) => s.settings.showQuickToolsBar ?? true);
  const updateSettings = useChartStore((s) => s.updateSettings);
  const triggerZoomIn = useChartStore((s) => s.triggerZoomIn);
  const triggerZoomOut = useChartStore((s) => s.triggerZoomOut);

  const chartKey = getDrawingChartKey(instrumentId, timeframe);
  const drawings = useDrawingStore((s) => s.drawingsByChartKey[chartKey]) ?? EMPTY_DRAWINGS;
  const activeTool = useDrawingStore((s) => s.activeTool);
  const eraserMode = useDrawingStore((s) => s.eraserMode);
  const favoriteTools = useDrawingStore((s) => s.favoriteTools);
  const stayInDrawingMode = useDrawingStore((s) => s.stayInDrawingMode);
  const hideAllDrawings = useDrawingStore((s) => s.hideAllDrawings);
  const lockAllDrawings = useDrawingStore((s) => s.lockAllDrawings);
  const magnetEnabled = useDrawingStore((s) => s.magnetEnabled);
  const magnetIntensity = useDrawingStore((s) => s.magnetIntensity);
  const alwaysRemoveLockedDrawings = useDrawingStore((s) => s.alwaysRemoveLockedDrawings);

  const setActiveTool = useDrawingStore((s) => s.setActiveTool);
  const setCursorVariant = useDrawingStore((s) => s.setCursorVariant);
  const setEraserMode = useDrawingStore((s) => s.setEraserMode);
  const toggleFavoriteTool = useDrawingStore((s) => s.toggleFavoriteTool);
  const toggleStayInDrawingMode = useDrawingStore((s) => s.toggleStayInDrawingMode);
  const toggleHideAllDrawings = useDrawingStore((s) => s.toggleHideAllDrawings);
  const toggleLockAllDrawings = useDrawingStore((s) => s.toggleLockAllDrawings);
  const toggleMagnet = useDrawingStore((s) => s.toggleMagnet);
  const setMagnetMode = useDrawingStore((s) => s.setMagnetMode);
  const setObjectsPanelOpen = useDrawingStore((s) => s.setObjectsPanelOpen);
  const clearChartDrawings = useDrawingStore((s) => s.clearChartDrawings);
  const toggleAlwaysRemoveLockedDrawings = useDrawingStore((s) => s.toggleAlwaysRemoveLockedDrawings);

  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const clearAllActiveIndicators = useIndicatorStore((s) => s.clearAllActiveIndicators);

  const [activeTab, setActiveTab] = useState<SheetCategoryId>('favorites');
  const [searchQuery, setSearchQuery] = useState('');
  const [subMenu, setSubMenu] = useState<'magnet' | 'hide' | 'remove' | null>(null);
  const [dragTranslateY, setDragTranslateY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setSubMenu(null);
      setDragTranslateY(0);
      dragStartYRef.current = null;
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subMenu) {
          setSubMenu(null);
        } else {
          onClose();
        }
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 640) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [open, onClose, subMenu]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const favoriteSections = useMemo(() => {
    const favSet = new Set(favoriteTools);
    return TOOL_CATEGORIES.map((cat) => ({
      sectionHeader: cat.sectionHeader,
      tools: cat.tools.filter((toolId) => favSet.has(toolId)),
    })).filter((sec) => sec.tools.length > 0);
  }, [favoriteTools]);

  const searchSections = useMemo(() => {
    if (!normalizedQuery) return [];
    return TOOL_CATEGORIES.map((cat) => ({
      sectionHeader: cat.sectionHeader,
      tools: cat.tools.filter((toolId) => {
        const meta = DRAWABLE_TOOL_META[toolId];
        return (
          meta.label.toLowerCase().includes(normalizedQuery) ||
          toolId.replace(/_/g, ' ').includes(normalizedQuery) ||
          cat.tabLabel.toLowerCase().includes(normalizedQuery)
        );
      }),
    })).filter((sec) => sec.tools.length > 0);
  }, [normalizedQuery]);

  if (!open) return null;

  const handleSelectDrawableTool = (toolId: DrawableToolType) => {
    if (activeTool === toolId) {
      setCursorVariant('crosshair');
    } else {
      setActiveTool(toolId);
      if (crosshairMode === 'hidden') {
        updateSettings({ crosshairMode: 'normal' });
      }
    }
    onClose();
  };

  const handleSelectMeasure = () => {
    if (activeTool === 'measure') {
      setCursorVariant('crosshair');
    } else {
      setActiveTool('measure');
      if (crosshairMode === 'hidden') {
        updateSettings({ crosshairMode: 'normal' });
      }
    }
    onClose();
  };

  const handleSelectEraser = () => {
    if (eraserMode) {
      setEraserMode(false);
    } else {
      setEraserMode(true);
    }
    onClose();
  };

  const removableDrawingsCount = alwaysRemoveLockedDrawings
    ? drawings.length
    : drawings.filter((d) => !d.locked).length;
  const indicatorsCount = activeIndicators.length;

  const renderToolCard = (toolId: DrawableToolType) => {
    const meta = DRAWABLE_TOOL_META[toolId];
    const { Icon, label } = meta;
    const isFav = favoriteTools.includes(toolId);
    const isSelected = activeTool === toolId;
    const displayLabel = toolId === 'text' ? 'Text' : label;

    return (
      <div
        key={toolId}
        role="button"
        tabIndex={0}
        data-testid={`mobile-drawing-card-${toolId}`}
        onClick={() => handleSelectDrawableTool(toolId)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSelectDrawableTool(toolId);
          }
        }}
        className={`relative flex min-h-[78px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition-colors select-none ${
          isSelected
            ? 'border-white bg-white/15 text-white'
            : 'border-white/15 bg-white/[0.06] text-[#e5e7eb] active:bg-white/[0.12]'
        }`}
      >
        <button
          type="button"
          data-testid={`mobile-favorite-star-${toolId}`}
          aria-label={isFav ? `Remove ${displayLabel} from favorites` : `Add ${displayLabel} to favorites`}
          onClick={(e) => {
            e.stopPropagation();
            toggleFavoriteTool(toolId);
          }}
          className={`absolute top-1.5 right-1.5 rounded-full p-1 transition-colors ${
            isFav ? 'text-amber-400' : 'text-[#6e717c] hover:text-amber-300'
          }`}
        >
          <Star className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
        </button>

        <Icon className="h-6 w-6 shrink-0" />
        <span className="line-clamp-2 text-[11.5px] leading-tight font-normal text-[#e5e7eb]">
          {displayLabel}
        </span>
      </div>
    );
  };

  const activeCategoryDef = TOOL_CATEGORIES.find((c) => c.id === activeTab) ?? null;

  return (
    <div
      data-testid="mobile-drawings-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Drawings"
      onClick={onClose}
      className="fixed inset-0 z-50 sm:hidden flex flex-col justify-end bg-black/15"
    >
      <div
        data-testid="mobile-drawings-sheet"
        onClick={(e) => e.stopPropagation()}
        style={dragTranslateY > 0 ? { transform: `translateY(${dragTranslateY}px)` } : undefined}
        className="flex h-[52dvh] max-h-[52dvh] w-full flex-col overflow-hidden rounded-t-[22px] border-t border-white/15 bg-black/45 text-[#e5e7eb] shadow-2xl backdrop-blur-xl transition-transform duration-75"
      >
        {/* Top Grab Handle + Title */}
        <div
          onPointerDown={(e) => {
            dragStartYRef.current = e.clientY;
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragStartYRef.current === null) return;
            const dy = Math.max(0, e.clientY - dragStartYRef.current);
            setDragTranslateY(dy);
          }}
          onPointerUp={(e) => {
            if (dragStartYRef.current === null) return;
            const dy = e.clientY - dragStartYRef.current;
            dragStartYRef.current = null;
            if (dy > 64) {
              onClose();
            } else {
              setDragTranslateY(0);
            }
          }}
          onPointerCancel={() => {
            dragStartYRef.current = null;
            setDragTranslateY(0);
          }}
          className="touch-none pt-2.5 pb-1 select-none"
        >
          <div className="mx-auto h-1 w-10 rounded-full bg-white/25" />
          <div className="flex items-center justify-between px-4 pt-2.5 pb-1.5">
            <h2 className="text-[20px] font-semibold tracking-tight text-white">Drawings</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawings"
              className="rounded-lg p-1.5 text-[#9ca3af] hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-4 pb-2.5">
          <div className="flex h-10 items-center gap-2.5 rounded-xl border border-white/15 bg-black/25 px-3.5">
            <Search className="h-4 w-4 shrink-0 text-[#a3a6b0]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (subMenu) setSubMenu(null);
              }}
              placeholder="Search"
              aria-label="Search drawings"
              data-testid="mobile-drawings-search"
              className="w-full bg-transparent text-[14px] text-white placeholder-[#8e929e] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="rounded-full p-0.5 text-[#9ca3af] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Category Tabs (hidden while actively filtering by search query) */}
        {!normalizedQuery && (
          <div
            role="tablist"
            aria-label="Drawing categories"
            className="flex shrink-0 items-center gap-1.5 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SHEET_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`mobile-drawings-tab-${tab.id}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSubMenu(null);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
                    active
                      ? 'bg-white/15 font-medium text-white'
                      : 'bg-transparent text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Sheet Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-1 pb-4 space-y-4">
          {normalizedQuery ? (
            searchSections.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-[#8e929e]">
                No drawing tools matching &ldquo;{searchQuery.trim()}&rdquo;
              </div>
            ) : (
              searchSections.map((sec) => (
                <section key={sec.sectionHeader} className="space-y-2">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    {sec.sectionHeader}
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {sec.tools.map((toolId) => renderToolCard(toolId))}
                  </div>
                </section>
              ))
            )
          ) : activeTab === 'favorites' ? (
            favoriteSections.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-[#8e929e]">
                No favorite tools yet. Tap the star icon on any drawing tool to add it here.
              </div>
            ) : (
              favoriteSections.map((sec) => (
                <section key={sec.sectionHeader} className="space-y-2">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    {sec.sectionHeader}
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {sec.tools.map((toolId) => renderToolCard(toolId))}
                  </div>
                </section>
              ))
            )
          ) : activeTab === 'tools' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                {/* 1. Measure */}
                <button
                  type="button"
                  data-testid="mobile-tool-measure"
                  onClick={handleSelectMeasure}
                  className={`flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                    activeTool === 'measure'
                      ? 'border-white bg-white font-medium text-[#111113]'
                      : 'border-white/15 bg-white/[0.06] text-[#e5e7eb] active:bg-white/[0.12]'
                  }`}
                >
                  <MeasureIcon className="h-6 w-6 shrink-0" />
                  <span className="text-[11.5px] leading-tight">Measure</span>
                </button>

                {/* 2. Eraser */}
                <button
                  type="button"
                  data-testid="mobile-tool-eraser"
                  onClick={handleSelectEraser}
                  className={`flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                    eraserMode
                      ? 'border-white bg-white font-medium text-[#111113]'
                      : 'border-white/15 bg-white/[0.06] text-[#e5e7eb] active:bg-white/[0.12]'
                  }`}
                >
                  <Eraser className="h-5 w-5 shrink-0" />
                  <span className="text-[11.5px] leading-tight">Eraser</span>
                </button>

                {/* 3. Keep drawing */}
                <button
                  type="button"
                  data-testid="mobile-tool-keep-drawing"
                  onClick={toggleStayInDrawingMode}
                  aria-pressed={stayInDrawingMode}
                  className={`flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                    stayInDrawingMode
                      ? 'border-white bg-white font-medium text-[#111113]'
                      : 'border-white/15 bg-white/[0.06] text-[#e5e7eb] active:bg-white/[0.12]'
                  }`}
                >
                  <KeepDrawingIcon className="h-6 w-6 shrink-0" />
                  <span className="text-[11.5px] leading-tight">Keep drawing</span>
                </button>

                {/* 4. Hide drawings + vertical options */}
                <div
                  className={`flex min-h-[78px] overflow-hidden rounded-2xl border transition-colors ${
                    hideAllDrawings
                      ? 'border-white bg-white text-[#111113]'
                      : 'border-white/15 bg-white/[0.06] text-[#e5e7eb]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="mobile-tool-hide-drawings"
                    onClick={toggleHideAllDrawings}
                    aria-pressed={hideAllDrawings}
                    className="flex flex-1 flex-col items-center justify-center gap-1.5 px-1.5 py-2.5 text-center"
                  >
                    {hideAllDrawings ? (
                      <EyeOff className="h-5 w-5 shrink-0" />
                    ) : (
                      <Eye className="h-5 w-5 shrink-0" />
                    )}
                    <span className="text-[11px] leading-tight">Hide drawings</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-tool-hide-menu-btn"
                    aria-label="Drawings visibility and list options"
                    onClick={() => setSubMenu((prev) => (prev === 'hide' ? null : 'hide'))}
                    className={`flex w-7 shrink-0 items-center justify-center border-l ${
                      hideAllDrawings
                        ? 'border-[#d4d4d8] text-[#111113]'
                        : 'border-white/15 text-[#b2b5be]'
                    }`}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>

                {/* 5. Lock all drawings */}
                <button
                  type="button"
                  data-testid="mobile-tool-lock-drawings"
                  onClick={toggleLockAllDrawings}
                  aria-pressed={lockAllDrawings}
                  className={`flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                    lockAllDrawings
                      ? 'border-white bg-white font-medium text-[#111113]'
                      : 'border-white/15 bg-white/[0.06] text-[#e5e7eb] active:bg-white/[0.12]'
                  }`}
                >
                  {lockAllDrawings ? (
                    <Lock className="h-5 w-5 shrink-0" />
                  ) : (
                    <Unlock className="h-5 w-5 shrink-0" />
                  )}
                  <span className="text-[11px] leading-tight">Lock all drawings</span>
                </button>

                {/* 6. Weak/Medium/Strong magnet + vertical options */}
                <div
                  className={`flex min-h-[78px] overflow-hidden rounded-2xl border transition-colors ${
                    magnetEnabled
                      ? 'border-white bg-white font-medium text-[#111113]'
                      : 'border-white/15 bg-white/[0.06] text-[#e5e7eb]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="mobile-tool-magnet"
                    onClick={toggleMagnet}
                    aria-pressed={magnetEnabled}
                    className="flex flex-1 flex-col items-center justify-center gap-1.5 px-1.5 py-2.5 text-center"
                  >
                    <HorseshoeMagnetIcon className="h-5 w-5 shrink-0" />
                    <span className="text-[11px] leading-tight">
                      {MAGNET_LABELS[magnetIntensity]}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-tool-magnet-menu-btn"
                    aria-label="Magnet intensity options"
                    onClick={() => setSubMenu((prev) => (prev === 'magnet' ? null : 'magnet'))}
                    className={`flex w-7 shrink-0 items-center justify-center border-l ${
                      magnetEnabled
                        ? 'border-[#d4d4d8] text-[#111113]'
                        : 'border-white/15 text-[#b2b5be]'
                    }`}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>

                {/* 7. Remove all objects + vertical options */}
                <div className="flex min-h-[78px] overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] text-[#e5e7eb]">
                  <button
                    type="button"
                    data-testid="mobile-tool-remove-objects"
                    onClick={() => setSubMenu((prev) => (prev === 'remove' ? null : 'remove'))}
                    className="flex flex-1 flex-col items-center justify-center gap-1.5 px-1.5 py-2.5 text-center active:bg-white/[0.12]"
                  >
                    <Trash2 className="h-5 w-5 shrink-0" />
                    <span className="text-[11px] leading-tight">Remove all objects</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-tool-remove-menu-btn"
                    aria-label="Remove objects options"
                    onClick={() => setSubMenu((prev) => (prev === 'remove' ? null : 'remove'))}
                    className="flex w-7 shrink-0 items-center justify-center border-l border-white/15 text-[#b2b5be]"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>

                {/* 8. Zoom In */}
                <button
                  type="button"
                  data-testid="mobile-tool-zoom-in"
                  onClick={triggerZoomIn}
                  className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-2 py-2.5 text-center text-[#e5e7eb] transition-colors active:bg-white/[0.12]"
                >
                  <ZoomIn className="h-5 w-5 shrink-0" />
                  <span className="text-[11.5px] leading-tight">Zoom In</span>
                </button>

                {/* 9. Zoom Out */}
                <button
                  type="button"
                  data-testid="mobile-tool-zoom-out"
                  onClick={triggerZoomOut}
                  className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-2 py-2.5 text-center text-[#e5e7eb] transition-colors active:bg-white/[0.12]"
                >
                  <ZoomOut className="h-5 w-5 shrink-0" />
                  <span className="text-[11.5px] leading-tight">Zoom Out</span>
                </button>
              </div>

              {/* Expandable Sub-Menus for Split Cards (Magnet / Hide / Remove) */}
              {subMenu === 'magnet' && (
                <div
                  data-testid="mobile-magnet-submenu"
                  className="rounded-2xl border border-[#32323a] bg-[#151518] p-2 space-y-1"
                >
                  {(['weak', 'medium', 'strong'] as const).map((intensity) => {
                    const selected = magnetEnabled && magnetIntensity === intensity;
                    return (
                      <button
                        key={intensity}
                        type="button"
                        onClick={() => {
                          setMagnetMode(true, intensity);
                          setSubMenu(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] ${
                          selected
                            ? 'bg-[#2a2a32] font-medium text-white'
                            : 'text-[#d1d4dc] active:bg-[#232329]'
                        }`}
                      >
                        <span>{MAGNET_LABELS[intensity]}</span>
                        {selected && <Check className="h-4 w-4 text-white" />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setMagnetMode(false);
                      setSubMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] ${
                      !magnetEnabled
                        ? 'bg-[#2a2a32] font-medium text-white'
                        : 'text-[#9ca3af] active:bg-[#232329]'
                    }`}
                  >
                    <span>Magnet Off</span>
                    {!magnetEnabled && <Check className="h-4 w-4 text-white" />}
                  </button>
                </div>
              )}

              {subMenu === 'hide' && (
                <div
                  data-testid="mobile-hide-submenu"
                  className="rounded-2xl border border-[#32323a] bg-[#151518] p-2 space-y-1"
                >
                  <button
                    type="button"
                    onClick={() => {
                      toggleHideAllDrawings();
                      setSubMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[#e5e7eb] active:bg-[#232329]"
                  >
                    <span>{hideAllDrawings ? 'Show all drawings' : 'Hide all drawings'}</span>
                    {hideAllDrawings ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setObjectsPanelOpen(true);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[#e5e7eb] active:bg-[#232329]"
                  >
                    <span>Manage drawings ({drawings.length})</span>
                    <Layers2 className="h-4 w-4 text-[#9ca3af]" />
                  </button>
                </div>
              )}

              {subMenu === 'remove' && (
                <div
                  data-testid="mobile-remove-submenu"
                  className="rounded-2xl border border-[#32323a] bg-[#151518] p-2 space-y-1"
                >
                  <button
                    type="button"
                    disabled={removableDrawingsCount === 0}
                    onClick={() => {
                      clearChartDrawings(chartKey, alwaysRemoveLockedDrawings);
                      setSubMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] text-[#e5e7eb] active:bg-[#232329] disabled:opacity-40"
                  >
                    <span>
                      Remove {removableDrawingsCount}{' '}
                      {removableDrawingsCount === 1 ? 'drawing' : 'drawings'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={indicatorsCount === 0}
                    onClick={() => {
                      clearAllActiveIndicators();
                      setSubMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] text-[#e5e7eb] active:bg-[#232329] disabled:opacity-40"
                  >
                    <span>
                      Remove {indicatorsCount}{' '}
                      {indicatorsCount === 1 ? 'indicator' : 'indicators'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={removableDrawingsCount === 0 && indicatorsCount === 0}
                    onClick={() => {
                      if (removableDrawingsCount > 0) {
                        clearChartDrawings(chartKey, alwaysRemoveLockedDrawings);
                      }
                      if (indicatorsCount > 0) {
                        clearAllActiveIndicators();
                      }
                      setSubMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] text-rose-400 active:bg-[#232329] disabled:opacity-40"
                  >
                    <span>
                      Remove {removableDrawingsCount}{' '}
                      {removableDrawingsCount === 1 ? 'drawing' : 'drawings'} &amp; {indicatorsCount}{' '}
                      {indicatorsCount === 1 ? 'indicator' : 'indicators'}
                    </span>
                  </button>
                  <div className="my-1 h-px bg-[#26262c]" />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={alwaysRemoveLockedDrawings}
                    onClick={toggleAlwaysRemoveLockedDrawings}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[#d1d4dc]"
                  >
                    <span>Always remove locked drawings</span>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        alwaysRemoveLockedDrawings ? 'bg-white' : 'bg-[#3f3f46]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                          alwaysRemoveLockedDrawings
                            ? 'translate-x-4.5 bg-[#111113]'
                            : 'translate-x-1 bg-[#d4d4d8]'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : activeCategoryDef ? (
            <section className="space-y-2">
              <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                {activeCategoryDef.sectionHeader}
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {activeCategoryDef.tools.map((toolId) => renderToolCard(toolId))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Sticky Bottom Toggle on Favorites Tab ("Show favorites on Chart") */}
        {!normalizedQuery && activeTab === 'favorites' && (
          <div className="flex shrink-0 items-center justify-between border-t border-white/15 bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-3 text-[14px] text-[#f1f2f4]">
              <PenStarIcon className="h-5 w-5 shrink-0 text-[#d1d4dc]" />
              <span>Show favorites on Chart</span>
            </div>
            <button
              type="button"
              role="switch"
              data-testid="mobile-toggle-favorites-on-chart"
              aria-label="Show favorites on Chart"
              aria-checked={showQuickToolsBar}
              onClick={() => updateSettings({ showQuickToolsBar: !showQuickToolsBar })}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                showQuickToolsBar ? 'bg-white' : 'bg-[#3a3a42]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  showQuickToolsBar
                    ? 'translate-x-6 bg-[#18181b]'
                    : 'translate-x-1 bg-[#d4d4d8]'
                }`}
              />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
