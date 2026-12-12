import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CandlestickChart,
  Check,
  ChevronDown,
  Paintbrush,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CHART_TIMEZONE_OPTIONS,
  TIMEFRAMES,
  type ChartSettings,
  type ChartTimezoneSetting,
  type CrosshairModeSetting,
  type PriceScaleModeSetting,
  type Timeframe,
} from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { ColorPaletteButton } from '../common/ColorPalettePopover';

type SettingsTab = 'symbol' | 'scales' | 'canvas';

const HEX_6_RE = /^#[0-9a-fA-F]{6}$/;

const PRICE_SCALE_MODE_OPTIONS: ReadonlyArray<{ value: PriceScaleModeSetting; label: string }> = [
  { value: 'normal', label: 'Normal (Linear)' },
  { value: 'logarithmic', label: 'Logarithmic' },
  { value: 'percentage', label: 'Percentage' },
];

const CROSSHAIR_MODE_OPTIONS: ReadonlyArray<{ value: CrosshairModeSetting; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'magnet', label: 'Magnet (OHLC Snap)' },
  { value: 'hidden', label: 'Hidden' },
];

const TIMEFRAME_SELECT_OPTIONS: ReadonlyArray<{ value: Timeframe; label: string }> =
  TIMEFRAMES.map((tf) => ({ value: tf.id, label: tf.label }));

const TIMEZONE_SELECT_OPTIONS: ReadonlyArray<{ value: ChartTimezoneSetting; label: string }> =
  CHART_TIMEZONE_OPTIONS.map((tz) => ({ value: tz.id, label: tz.label }));

function SettingsSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  testId,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  ariaLabel: string;
  testId?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [mobileMenuStyle, setMobileMenuStyle] = useState<React.CSSProperties | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const selectedOption = options[selectedIndex];

  const computeOpenUpward = () => {
    const el = containerRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    let boundaryTop = 0;
    let boundaryBottom = window.innerHeight;
    let parent = el.parentElement;
    while (parent) {
      const overflowY = window.getComputedStyle(parent).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') {
        const pRect = parent.getBoundingClientRect();
        boundaryTop = Math.max(boundaryTop, pRect.top);
        boundaryBottom = Math.min(boundaryBottom, pRect.bottom);
        break;
      }
      parent = parent.parentElement;
    }
    const estimatedMenuHeight = Math.min(options.length * 36 + 12, 232);
    const spaceBelow = boundaryBottom - rect.bottom;
    const spaceAbove = rect.top - boundaryTop;
    return spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;
  };

  const updateMobileMenuPosition = useCallback(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 640) {
      setMobileMenuStyle(null);
      return;
    }
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const width = Math.min(rect.width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left));
    const estimatedMenuHeight = Math.min(options.length * 36 + 12, 224);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    if (spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow) {
      setMobileMenuStyle({
        position: 'fixed',
        left,
        width,
        bottom: Math.max(8, window.innerHeight - rect.top + 4),
        maxHeight: Math.max(112, Math.min(224, spaceAbove - 4)),
      });
    } else {
      setMobileMenuStyle({
        position: 'fixed',
        left,
        width,
        top: Math.max(8, rect.bottom + 4),
        maxHeight: Math.max(112, Math.min(224, spaceBelow - 4)),
      });
    }
  }, [options.length]);

  useLayoutEffect(() => {
    if (!menuOpen) {
      setMobileMenuStyle(null);
      return;
    }
    updateMobileMenuPosition();
  }, [menuOpen, updateMobileMenuPosition]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onViewportChange = (e?: Event) => {
      if (e && menuRef.current && e.target === menuRef.current) return;
      if (window.innerWidth < 640) {
        updateMobileMenuPosition();
      } else {
        setMobileMenuStyle(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [menuOpen, updateMobileMenuPosition]);

  const openMenu = () => {
    setOpenUpward(computeOpenUpward());
    setHighlightedIndex(selectedIndex);
    setMenuOpen(true);
  };

  const handleSelect = (nextValue: T) => {
    onChange(nextValue);
    setMenuOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!menuOpen) {
        openMenu();
      } else {
        setHighlightedIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!menuOpen) {
        openMenu();
      } else {
        setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === 'Home' && menuOpen) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && menuOpen) {
      e.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if ((e.key === 'Enter' || e.key === ' ') && menuOpen) {
      e.preventDefault();
      const target = options[highlightedIndex];
      if (target) {
        handleSelect(target.value);
      }
    }
  };

  const renderMenuOptions = () =>
    options.map((opt, idx) => {
      const selected = opt.value === value;
      const highlighted = idx === highlightedIndex;
      return (
        <button
          key={opt.value}
          type="button"
          role="option"
          aria-selected={selected}
          title={opt.label}
          onMouseEnter={() => setHighlightedIndex(idx)}
          onClick={() => handleSelect(opt.value)}
          className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
            selected
              ? 'bg-[#2a2a30] font-medium text-white'
              : highlighted
                ? 'bg-[#25252b] text-white'
                : 'text-[#d1d4dc] hover:bg-[#25252b] hover:text-white'
          }`}
        >
          <span className="min-w-0 flex-1 truncate">{opt.label}</span>
          {selected && (
            <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-white" />
          )}
        </button>
      );
    });

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-[196px] min-w-0 flex-1 sm:flex-none sm:max-w-none sm:w-52 sm:shrink-0"
    >
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={menuOpen}
        data-testid={testId}
        title={selectedOption?.label ?? value}
        onClick={() => {
          if (menuOpen) {
            setMenuOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-[#3a3a40] bg-[#161618] px-3 sm:px-3.5 text-left text-[13px] text-[#e5e7eb] transition-colors hover:border-[#52525b] focus:border-[#6b6b76] focus:outline-none cursor-pointer"
      >
        <span className="min-w-0 flex-1 truncate">{selectedOption?.label ?? value}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-[#a3a6b0] transition-transform duration-150 ${
            menuOpen ? 'rotate-180 text-white' : ''
          }`}
        />
      </button>

      {menuOpen &&
        (mobileMenuStyle && typeof document !== 'undefined'
          ? createPortal(
              <div
                ref={menuRef}
                role="listbox"
                aria-label={ariaLabel}
                onClick={(e) => e.stopPropagation()}
                style={mobileMenuStyle}
                className="z-[70] overflow-y-auto rounded-xl border border-[#2e2e34] bg-[#1c1c20] py-1.5 shadow-2xl"
              >
                {renderMenuOptions()}
              </div>,
              document.body,
            )
          : (
            <div
              ref={menuRef}
              role="listbox"
              aria-label={ariaLabel}
              className={`absolute left-0 z-50 w-full max-h-56 overflow-y-auto rounded-xl border border-[#2e2e34] bg-[#1c1c20] py-1.5 shadow-2xl ${
                openUpward ? 'bottom-full mb-1' : 'top-full mt-1'
              }`}
            >
              {renderMenuOptions()}
            </div>
          ))}
    </div>
  );
}

function SettingsCheckbox({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}) {
  return (
    <span className="relative inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center">
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-colors ${
          checked
            ? 'border-white bg-white text-[#111113]'
            : 'border-[#5a5a64] bg-transparent text-transparent hover:border-[#8e929e]'
        }`}
      >
        <Check className="h-3.5 w-3.5 stroke-[3]" />
      </span>
    </span>
  );
}

function HexColorControl({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (hex: string) => void;
  label: string;
}) {
  const [draftHex, setDraftHex] = useState(value);

  useEffect(() => {
    setDraftHex(value);
  }, [value]);

  return (
    <div className="flex items-center gap-2 shrink-0">
      <ColorPaletteButton
        color={HEX_6_RE.test(value) ? value : '#000000'}
        onChange={onChange}
        align="right"
        variant="swatch"
      />
      <input
        type="text"
        aria-label={`${label} hex`}
        value={draftHex}
        onChange={(e) => {
          const v = e.target.value;
          if (/^#[0-9a-fA-F]{0,6}$/.test(v)) {
            setDraftHex(v);
            if (HEX_6_RE.test(v)) {
              onChange(v);
            }
          }
        }}
        onBlur={() => {
          if (!HEX_6_RE.test(draftHex)) {
            setDraftHex(value);
          }
        }}
        className="w-20 sm:w-22 rounded-lg border border-[#3a3a40] bg-[#161618] px-2 sm:px-2.5 py-1.5 font-mono-num text-[12px] text-[#e5e7eb] focus:border-[#6b6b76] focus:outline-none"
      />
    </div>
  );
}

export function ChartSettingsModal() {
  const open = useChartStore((s) => s.settingsModalOpen);
  const setOpen = useChartStore((s) => s.setSettingsModalOpen);
  const settings = useChartStore((s) => s.settings);
  const timeframe = useChartStore((s) => s.timeframe);
  const setTimeframe = useChartStore((s) => s.setTimeframe);
  const updateSettings = useChartStore((s) => s.updateSettings);
  const setTheme = useChartStore((s) => s.setTheme);
  const resetSettings = useChartStore((s) => s.resetSettings);

  const [activeTab, setActiveTab] = useState<SettingsTab>('symbol');
  const [syncWickAndBorder, setSyncWickAndBorder] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isMobileView, setIsMobileView] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  const initialSnapshotRef = useRef<{ settings: ChartSettings; timeframe: Timeframe } | null>(null);
  const templateRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setTemplateMenuOpen(false);
      initialSnapshotRef.current = null;
      return;
    }
    const state = useChartStore.getState();
    initialSnapshotRef.current = {
      settings: { ...state.settings },
      timeframe: state.timeframe,
    };
    setDragOffset({ x: 0, y: 0 });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (templateMenuOpen) {
          setTemplateMenuOpen(false);
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen, templateMenuOpen]);

  useEffect(() => {
    if (!templateMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (templateRef.current && !templateRef.current.contains(e.target as Node)) {
        setTemplateMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [templateMenuOpen]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const maxX = Math.max(80, window.innerWidth / 2 - 80);
      const maxY = Math.max(80, window.innerHeight / 2 - 60);
      setDragOffset({
        x: Math.max(-maxX, Math.min(maxX, drag.originX + dx)),
        y: Math.max(-maxY, Math.min(maxY, drag.originY + dy)),
      });
    };

    const onPointerUp = () => {
      dragStateRef.current = null;
    };

    const onResize = () => {
      const mobile = window.innerWidth < 640;
      setIsMobileView(mobile);
      if (mobile) {
        dragStateRef.current = null;
        setDragOffset({ x: 0, y: 0 });
      }
    };
    onResize();

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  if (!open) return null;

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) return;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: dragOffset.x,
      originY: dragOffset.y,
    };
  };

  const handleCancel = () => {
    if (initialSnapshotRef.current) {
      updateSettings(initialSnapshotRef.current.settings);
      setTimeframe(initialSnapshotRef.current.timeframe);
    }
    setOpen(false);
  };

  const handleBullishBodyChange = (color: string) => {
    if (syncWickAndBorder) {
      updateSettings({
        bullishColor: color,
        bullishWickColor: color,
        bullishBorderColor: color,
      });
    } else {
      updateSettings({ bullishColor: color });
    }
  };

  const handleBearishBodyChange = (color: string) => {
    if (syncWickAndBorder) {
      updateSettings({
        bearishColor: color,
        bearishWickColor: color,
        bearishBorderColor: color,
      });
    } else {
      updateSettings({ bearishColor: color });
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; Icon: typeof CandlestickChart }> = [
    { id: 'symbol', label: 'Symbol', Icon: CandlestickChart },
    { id: 'scales', label: 'Scales and lines', Icon: SlidersHorizontal },
    { id: 'canvas', label: 'Canvas', Icon: Paintbrush },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={() => setOpen(false)}
    >
      <div
        ref={dialogRef}
        data-testid="chart-settings-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
        }}
        className="flex w-full max-w-[640px] max-h-[90dvh] sm:max-h-none flex-col rounded-2xl border border-[#2c2c30] bg-[#161618]/95 text-[#d1d4dc] shadow-2xl backdrop-blur-xl"
      >
        {/* Draggable Header */}
        <div
          onPointerDown={handleHeaderPointerDown}
          data-testid="settings-drag-header"
          title="Drag to move Settings"
          className="flex cursor-default sm:cursor-grab sm:active:cursor-grabbing items-center justify-between px-4 pt-4 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 select-none"
        >
          <h2 className="text-[17px] sm:text-[18px] font-semibold tracking-tight text-[#f1f2f4]">
            Settings
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-[#a3a6b0] transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-5 w-5 stroke-[1.75]" />
          </button>
        </div>

        {/* Body: Stacked Top Tabs on Mobile (< sm), Two-Column Sidebar + Panel on Desktop (sm:) */}
        <div className="flex flex-col sm:flex-row min-h-0 sm:min-h-[380px] max-h-[calc(90dvh-114px)] sm:max-h-[68vh] px-3.5 sm:px-4 pb-2 gap-2.5 sm:gap-2">
          {/* Category Navigation */}
          <nav
            aria-label="Settings sections"
            className="flex w-full shrink-0 items-center gap-1 overflow-x-auto rounded-xl border border-[#2a2a30] bg-[#101012] p-1 sm:block sm:w-48 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:px-1.5 sm:py-1 sm:space-y-1"
          >
            {tabs.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex flex-auto sm:flex-none sm:w-full items-center justify-center sm:justify-start gap-1.5 sm:gap-3 whitespace-nowrap sm:whitespace-normal rounded-lg px-2 py-2 sm:px-3 sm:py-2.5 text-center sm:text-left text-[12px] sm:text-[13.5px] transition-colors ${
                    active
                      ? 'bg-[#2a2a2e] font-medium text-white'
                      : 'text-[#b2b5be] hover:bg-[#222226] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px] shrink-0 stroke-[1.75]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Settings Panel */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden sm:overflow-x-visible px-1.5 py-2 space-y-5 sm:px-5 sm:py-2 sm:space-y-6">
            {activeTab === 'symbol' && (
              <div className="space-y-5 sm:space-y-6">
                <section className="space-y-3.5 sm:space-y-4">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Candles
                  </h3>

                  <label className="flex items-center gap-3 text-[13px] sm:text-[13.5px] text-[#e5e7eb] cursor-pointer select-none">
                    <SettingsCheckbox
                      checked={syncWickAndBorder}
                      onChange={setSyncWickAndBorder}
                      ariaLabel="Sync wick and border"
                    />
                    <span>Sync wick &amp; border</span>
                  </label>

                  {/* Body */}
                  <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <span className="shrink-0 text-[13px] sm:w-24 sm:text-[13.5px] text-[#e5e7eb]">
                      Body
                    </span>
                    <div className="flex items-center gap-2.5">
                      <ColorPaletteButton
                        label="Bullish body"
                        color={settings.bullishColor}
                        onChange={handleBullishBodyChange}
                        variant="swatch"
                      />
                      <ColorPaletteButton
                        label="Bearish body"
                        color={settings.bearishColor}
                        onChange={handleBearishBodyChange}
                        variant="swatch"
                      />
                    </div>
                  </div>

                  {/* Borders */}
                  <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <span className="shrink-0 text-[13px] sm:w-24 sm:text-[13.5px] text-[#e5e7eb]">
                      Borders
                    </span>
                    <div className="flex items-center gap-2.5">
                      <ColorPaletteButton
                        label="Bullish border"
                        color={settings.bullishBorderColor}
                        onChange={(bullishBorderColor) => updateSettings({ bullishBorderColor })}
                        variant="swatch"
                      />
                      <ColorPaletteButton
                        label="Bearish border"
                        color={settings.bearishBorderColor}
                        onChange={(bearishBorderColor) => updateSettings({ bearishBorderColor })}
                        variant="swatch"
                      />
                    </div>
                  </div>

                  {/* Wick */}
                  <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <span className="shrink-0 text-[13px] sm:w-24 sm:text-[13.5px] text-[#e5e7eb]">
                      Wick
                    </span>
                    <div className="flex items-center gap-2.5">
                      <ColorPaletteButton
                        label="Bullish wick"
                        color={settings.bullishWickColor}
                        onChange={(bullishWickColor) => updateSettings({ bullishWickColor })}
                        variant="swatch"
                      />
                      <ColorPaletteButton
                        label="Bearish wick"
                        color={settings.bearishWickColor}
                        onChange={(bearishWickColor) => updateSettings({ bearishWickColor })}
                        variant="swatch"
                      />
                    </div>
                  </div>
                </section>

                <section className="space-y-3.5 sm:space-y-4 pt-1 sm:pt-2">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Data Modification
                  </h3>

                  {/* Timeframes */}
                  <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <span className="shrink-0 text-[13px] sm:w-24 sm:text-[13.5px] text-[#e5e7eb]">
                      Timeframes
                    </span>
                    <SettingsSelect
                      ariaLabel="Timeframe"
                      testId="settings-timeframe-select"
                      value={timeframe}
                      options={TIMEFRAME_SELECT_OPTIONS}
                      onChange={setTimeframe}
                    />
                  </div>

                  {/* Timezone */}
                  <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <span className="shrink-0 text-[13px] sm:w-24 sm:text-[13.5px] text-[#e5e7eb]">
                      Timezone
                    </span>
                    <SettingsSelect
                      ariaLabel="Timezone"
                      testId="settings-timezone-select"
                      value={settings.timezone ?? 'UTC-5'}
                      options={TIMEZONE_SELECT_OPTIONS}
                      onChange={(timezone) => updateSettings({ timezone })}
                    />
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'scales' && (
              <div className="space-y-5 sm:space-y-6">
                <section className="space-y-3.5 sm:space-y-4">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Price Scale
                  </h3>

                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      Scale Mode
                    </span>
                    <SettingsSelect
                      ariaLabel="Scale Mode"
                      testId="settings-scale-mode-select"
                      value={settings.priceScaleMode}
                      options={PRICE_SCALE_MODE_OPTIONS}
                      onChange={(priceScaleMode) => updateSettings({ priceScaleMode })}
                    />
                  </div>

                  <label className="flex items-center gap-3 text-[13px] sm:text-[13.5px] text-[#e5e7eb] cursor-pointer select-none">
                    <SettingsCheckbox
                      checked={settings.autoScale}
                      onChange={(autoScale) => updateSettings({ autoScale })}
                      ariaLabel="Auto-Fit Price Scale"
                    />
                    <span>Auto-Fit Price Scale</span>
                  </label>
                </section>

                <section className="space-y-3.5 sm:space-y-4 pt-1 sm:pt-2">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Crosshair
                  </h3>

                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      Crosshair Mode
                    </span>
                    <SettingsSelect
                      ariaLabel="Crosshair Mode"
                      testId="settings-crosshair-mode-select"
                      value={settings.crosshairMode}
                      options={CROSSHAIR_MODE_OPTIONS}
                      onChange={(crosshairMode) => updateSettings({ crosshairMode })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      Crosshair Line
                    </span>
                    <HexColorControl
                      label="Crosshair Line"
                      value={settings.crosshairColor}
                      onChange={(crosshairColor) => updateSettings({ crosshairColor })}
                    />
                  </div>
                </section>

                <section className="space-y-3.5 sm:space-y-4 pt-1 sm:pt-2">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Position Tools
                  </h3>

                  <label
                    data-testid="toggle-position-progress-line"
                    className="flex items-start gap-3 text-[13px] sm:text-[13.5px] text-[#e5e7eb] cursor-pointer select-none"
                  >
                    <span className="pt-0.5">
                      <SettingsCheckbox
                        checked={settings.showPositionProgressLine ?? true}
                        onChange={(showPositionProgressLine) =>
                          updateSettings({ showPositionProgressLine })
                        }
                        ariaLabel="Position Dotted Line"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div>Position Dotted Line</div>
                      <div className="text-[11.5px] text-[#8e929e]">
                        Show dotted line from entry to exit on Long/Short positions
                      </div>
                    </div>
                  </label>
                </section>
              </div>
            )}

            {activeTab === 'canvas' && (
              <div className="space-y-5 sm:space-y-6">
                <section className="space-y-3">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Clean Chart
                  </h3>
                  <label
                    data-testid="toggle-clean-chart"
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#2c2c32] bg-[#1c1c20]/60 px-3 sm:px-3.5 py-2.5 cursor-pointer hover:border-[#3f3f46]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] sm:text-[13.5px] font-medium text-white">
                        Clean Chart
                      </div>
                      <div className="text-[11.5px] leading-snug sm:leading-normal text-[#8e929e]">
                        Hide top-left OHLC status bar and turn off chart grid
                      </div>
                    </div>
                    <SettingsCheckbox
                      checked={settings.cleanChart ?? false}
                      onChange={(enabled) =>
                        updateSettings({
                          cleanChart: enabled,
                          showGrid: !enabled,
                        })
                      }
                      ariaLabel="Clean Chart"
                    />
                  </label>
                </section>

                <section className="space-y-3 pt-1">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Theme Preset
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`whitespace-nowrap rounded-lg border px-2.5 sm:px-3 py-2 text-[12.5px] sm:text-[13px] font-medium transition-colors ${
                        settings.theme === 'dark'
                          ? 'border-white bg-[#2a2a2e] text-white'
                          : 'border-[#3a3a40] bg-transparent text-[#a3a6b0] hover:text-white'
                      }`}
                    >
                      Dark Terminal
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`whitespace-nowrap rounded-lg border px-2.5 sm:px-3 py-2 text-[12.5px] sm:text-[13px] font-medium transition-colors ${
                        settings.theme === 'light'
                          ? 'border-white bg-[#2a2a2e] text-white'
                          : 'border-[#3a3a40] bg-transparent text-[#a3a6b0] hover:text-white'
                      }`}
                    >
                      Light Terminal
                    </button>
                  </div>
                </section>

                <section className="space-y-3.5 pt-1">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Chart &amp; Grid
                  </h3>

                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      Background
                    </span>
                    <HexColorControl
                      label="Canvas Background"
                      value={settings.backgroundColor}
                      onChange={(backgroundColor) => updateSettings({ backgroundColor })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      Grid Lines
                    </span>
                    <HexColorControl
                      label="Grid Lines"
                      value={settings.gridColor}
                      onChange={(gridColor) => updateSettings({ gridColor })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      Scale Text
                    </span>
                    <HexColorControl
                      label="Scale Text"
                      value={settings.textColor}
                      onChange={(textColor) => updateSettings({ textColor })}
                    />
                  </div>

                  <label className="flex items-center gap-3 text-[13px] sm:text-[13.5px] text-[#e5e7eb] cursor-pointer select-none">
                    <SettingsCheckbox
                      checked={settings.showGrid}
                      onChange={(showGrid) => updateSettings({ showGrid })}
                      ariaLabel="Show Grid Lines"
                    />
                    <span>Show Grid Lines</span>
                  </label>
                </section>

                <section className="space-y-3 pt-1">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    {isMobileView ? 'Navigation & Zoom' : 'Navigation & Scroll'}
                  </h3>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[13px] sm:text-[13.5px] text-[#e5e7eb]">
                      <span>
                        {isMobileView ? 'Touch Zoom Sensitivity' : 'Mouse Scroll Sensitivity'}
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-white">
                        {(settings.scrollSensitivity ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={2.5}
                      step={0.25}
                      value={settings.scrollSensitivity ?? 1}
                      data-testid="scroll-sensitivity-slider"
                      aria-label={
                        isMobileView ? 'Touch Zoom Sensitivity' : 'Mouse Scroll Sensitivity'
                      }
                      onChange={(e) =>
                        updateSettings({ scrollSensitivity: Number(e.target.value) })
                      }
                      className="w-full cursor-pointer accent-white"
                    />
                    <div className="flex justify-between text-[10.5px] sm:text-[11px] text-[#8e929e]">
                      <span>0.25x (Slower)</span>
                      <span>1.00x (Default)</span>
                      <span>2.50x (Faster)</span>
                    </div>
                  </div>
                </section>

                <section className="space-y-3 pt-1">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#8e929e]">
                    Toolbar
                  </h3>
                  <label
                    data-testid="toggle-quick-tools-bar"
                    className="flex items-center gap-3 text-[13px] sm:text-[13.5px] text-[#e5e7eb] cursor-pointer select-none"
                  >
                    <SettingsCheckbox
                      checked={settings.showQuickToolsBar ?? true}
                      onChange={(showQuickToolsBar) => updateSettings({ showQuickToolsBar })}
                      ariaLabel="Show Quick Tool Access Bar"
                    />
                    <span>Show Quick Tool Access Bar</span>
                  </label>
                </section>
              </div>
            )}
          </div>
        </div>

        {/* Footer: Template on Left, Cancel + Ok on Right */}
        <div className="flex items-center justify-between gap-2 border-t border-[#25252a] sm:border-t-0 px-4 py-3 sm:px-6 sm:py-4">
          <div className="relative" ref={templateRef}>
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg border border-[#3a3a40] bg-transparent px-3 sm:px-3.5 py-1.5 text-[12.5px] sm:text-[13px] font-medium text-[#e5e7eb] transition-colors hover:border-[#5a5a64] hover:text-white"
            >
              <span>Template</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#a3a6b0]" />
            </button>

            {templateMenuOpen && (
              <div className="absolute bottom-11 left-0 z-50 w-48 rounded-xl border border-[#2e2e34] bg-[#1c1c20] py-1.5 text-xs text-[#d1d4dc] shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setTheme('dark');
                    setTemplateMenuOpen(false);
                  }}
                  className="flex w-full items-center px-3.5 py-2 text-left hover:bg-[#2a2a30] hover:text-white"
                >
                  Apply Dark Defaults
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTheme('light');
                    setTemplateMenuOpen(false);
                  }}
                  className="flex w-full items-center px-3.5 py-2 text-left hover:bg-[#2a2a30] hover:text-white"
                >
                  Apply Light Defaults
                </button>
                <div className="my-1 h-px bg-[#2c2c32]" />
                <button
                  type="button"
                  onClick={() => {
                    resetSettings();
                    setTemplateMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-rose-400 hover:bg-[#2a2a30] hover:text-rose-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset All Settings</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-[#d1d4dc]/70 bg-transparent px-3.5 sm:px-4 py-1.5 text-[12.5px] sm:text-[13px] font-medium text-white transition-colors hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-[#f1f2f4] px-3.5 sm:px-4 py-1.5 text-[12.5px] sm:text-[13px] font-semibold text-[#111113] transition-colors hover:bg-white"
            >
              Ok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
