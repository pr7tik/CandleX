import { useEffect, useRef, useState } from 'react';
import {
  CandlestickChart,
  ChevronDown,
  Paintbrush,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ChartSettings,
  CrosshairModeSetting,
  PriceScaleModeSetting,
} from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { ColorPaletteButton } from '../common/ColorPalettePopover';

type SettingsTab = 'symbol' | 'scales' | 'canvas';

const HEX_6_RE = /^#[0-9a-fA-F]{6}$/;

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
    <div className="flex items-center gap-2">
      <ColorPaletteButton
        color={HEX_6_RE.test(value) ? value : '#000000'}
        onChange={onChange}
        align="right"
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
        className="w-20 rounded-md border border-[#2c2c32] bg-[#0b0b0d] px-2 py-1 font-mono-num text-[11px] text-[#e5e7eb] focus:border-[#4b4b55] focus:outline-none"
      />
    </div>
  );
}

export function ChartSettingsModal() {
  const open = useChartStore((s) => s.settingsModalOpen);
  const setOpen = useChartStore((s) => s.setSettingsModalOpen);
  const settings = useChartStore((s) => s.settings);
  const updateSettings = useChartStore((s) => s.updateSettings);
  const setTheme = useChartStore((s) => s.setTheme);
  const resetSettings = useChartStore((s) => s.resetSettings);

  const [activeTab, setActiveTab] = useState<SettingsTab>('symbol');
  const [syncWickAndBorder, setSyncWickAndBorder] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const initialSnapshotRef = useRef<ChartSettings | null>(null);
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
    initialSnapshotRef.current = { ...useChartStore.getState().settings };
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

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  if (!open) return null;

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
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
      updateSettings(initialSnapshotRef.current);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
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
        className="flex w-full max-w-[580px] flex-col rounded-xl border border-[#26262b] bg-[#141416] text-[#d1d4dc] shadow-2xl"
      >
        {/* Draggable Header */}
        <div
          onPointerDown={handleHeaderPointerDown}
          data-testid="settings-drag-header"
          title="Drag to move Settings"
          className="flex cursor-grab active:cursor-grabbing items-center justify-between border-b border-[#222227] px-5 py-3.5 select-none"
        >
          <h2 className="text-[15px] font-semibold tracking-tight text-white">Settings</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-[#8e929e] transition-colors hover:bg-[#222226] hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-Column Body */}
        <div className="flex min-h-[340px] max-h-[68vh]">
          {/* Left Category Sidebar */}
          <nav
            aria-label="Settings sections"
            className="w-44 shrink-0 border-r border-[#222227] p-2.5 space-y-1"
          >
            {tabs.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition-colors ${
                    active
                      ? 'bg-[#242429] font-medium text-white'
                      : 'text-[#a3a6b0] hover:bg-[#1c1c21] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Settings Panel */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {activeTab === 'symbol' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Candles
                  </h3>
                  <label className="flex items-center gap-2 text-xs text-[#a3a6b0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncWickAndBorder}
                      onChange={(e) => setSyncWickAndBorder(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-white"
                    />
                    <span>Sync wick &amp; border</span>
                  </label>
                </div>

                {/* Body */}
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#e5e7eb]">Body</span>
                  <div className="flex items-center gap-2">
                    <ColorPaletteButton
                      label="Bull"
                      color={settings.bullishColor}
                      onChange={handleBullishBodyChange}
                      align="right"
                    />
                    <ColorPaletteButton
                      label="Bear"
                      color={settings.bearishColor}
                      onChange={handleBearishBodyChange}
                      align="right"
                    />
                  </div>
                </div>

                {/* Borders */}
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#e5e7eb]">Borders</span>
                  <div className="flex items-center gap-2">
                    <ColorPaletteButton
                      label="Bull"
                      color={settings.bullishBorderColor}
                      onChange={(bullishBorderColor) => updateSettings({ bullishBorderColor })}
                      align="right"
                    />
                    <ColorPaletteButton
                      label="Bear"
                      color={settings.bearishBorderColor}
                      onChange={(bearishBorderColor) => updateSettings({ bearishBorderColor })}
                      align="right"
                    />
                  </div>
                </div>

                {/* Wick */}
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#e5e7eb]">Wick</span>
                  <div className="flex items-center gap-2">
                    <ColorPaletteButton
                      label="Bull"
                      color={settings.bullishWickColor}
                      onChange={(bullishWickColor) => updateSettings({ bullishWickColor })}
                      align="right"
                    />
                    <ColorPaletteButton
                      label="Bear"
                      color={settings.bearishWickColor}
                      onChange={(bearishWickColor) => updateSettings({ bearishWickColor })}
                      align="right"
                    />
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'scales' && (
              <div className="space-y-5">
                <section className="space-y-3.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Price Scale
                  </h3>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-[#e5e7eb]">Scale Mode</span>
                    <select
                      value={settings.priceScaleMode}
                      onChange={(e) =>
                        updateSettings({
                          priceScaleMode: e.target.value as PriceScaleModeSetting,
                        })
                      }
                      className="rounded-md border border-[#2c2c32] bg-[#0b0b0d] px-2.5 py-1.5 text-xs text-white focus:border-[#4b4b55] focus:outline-none"
                    >
                      <option value="normal">Normal (Linear)</option>
                      <option value="logarithmic">Logarithmic</option>
                      <option value="percentage">Percentage</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-between text-[13px] text-[#e5e7eb] cursor-pointer">
                    <span>Auto-Fit Price Scale</span>
                    <input
                      type="checkbox"
                      checked={settings.autoScale}
                      onChange={(e) => updateSettings({ autoScale: e.target.checked })}
                      className="h-4 w-4 rounded accent-white"
                    />
                  </label>
                </section>

                <section className="space-y-3.5 border-t border-[#222227] pt-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Crosshair
                  </h3>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-[#e5e7eb]">Crosshair Mode</span>
                    <select
                      value={settings.crosshairMode}
                      onChange={(e) =>
                        updateSettings({
                          crosshairMode: e.target.value as CrosshairModeSetting,
                        })
                      }
                      className="rounded-md border border-[#2c2c32] bg-[#0b0b0d] px-2.5 py-1.5 text-xs text-white focus:border-[#4b4b55] focus:outline-none"
                    >
                      <option value="normal">Normal</option>
                      <option value="magnet">Magnet (OHLC Snap)</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-[#e5e7eb]">Crosshair Line</span>
                    <HexColorControl
                      label="Crosshair Line"
                      value={settings.crosshairColor}
                      onChange={(crosshairColor) => updateSettings({ crosshairColor })}
                    />
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'canvas' && (
              <div className="space-y-5">
                <section className="space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Clean Chart
                  </h3>
                  <label
                    data-testid="toggle-clean-chart"
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#26262b] bg-[#0b0b0d] px-3 py-2.5 cursor-pointer hover:border-[#3a3a42]"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-white">Clean Chart</div>
                      <div className="text-[11px] text-[#787b86]">
                        Hide top-left OHLC status bar and turn off chart grid
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.cleanChart ?? false}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        updateSettings({
                          cleanChart: enabled,
                          showGrid: !enabled,
                        });
                      }}
                      className="h-4 w-4 shrink-0 rounded accent-white"
                    />
                  </label>
                </section>

                <section className="space-y-2.5 border-t border-[#222227] pt-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Theme Preset
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        settings.theme === 'dark'
                          ? 'border-white bg-[#242429] text-white'
                          : 'border-[#26262b] bg-[#0b0b0d] text-[#8e929e] hover:text-white'
                      }`}
                    >
                      Dark Terminal
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        settings.theme === 'light'
                          ? 'border-white bg-[#242429] text-white'
                          : 'border-[#26262b] bg-[#0b0b0d] text-[#8e929e] hover:text-white'
                      }`}
                    >
                      Light Terminal
                    </button>
                  </div>
                </section>

                <section className="space-y-3 border-t border-[#222227] pt-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Chart &amp; Grid
                  </h3>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-[#e5e7eb]">Background</span>
                    <HexColorControl
                      label="Canvas Background"
                      value={settings.backgroundColor}
                      onChange={(backgroundColor) => updateSettings({ backgroundColor })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-[#e5e7eb]">Grid Lines</span>
                    <HexColorControl
                      label="Grid Lines"
                      value={settings.gridColor}
                      onChange={(gridColor) => updateSettings({ gridColor })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-[#e5e7eb]">Scale Text</span>
                    <HexColorControl
                      label="Scale Text"
                      value={settings.textColor}
                      onChange={(textColor) => updateSettings({ textColor })}
                    />
                  </div>

                  <label className="flex items-center justify-between text-[13px] text-[#e5e7eb] cursor-pointer">
                    <span>Show Grid Lines</span>
                    <input
                      type="checkbox"
                      checked={settings.showGrid}
                      onChange={(e) => updateSettings({ showGrid: e.target.checked })}
                      className="h-4 w-4 rounded accent-white"
                    />
                  </label>
                </section>

                <section className="space-y-3 border-t border-[#222227] pt-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#787b86]">
                    Toolbar
                  </h3>
                  <label
                    data-testid="toggle-quick-tools-bar"
                    className="flex items-center justify-between text-[13px] text-[#e5e7eb] cursor-pointer"
                  >
                    <span>Show Quick Tool Access Bar</span>
                    <input
                      type="checkbox"
                      checked={settings.showQuickToolsBar ?? true}
                      onChange={(e) => updateSettings({ showQuickToolsBar: e.target.checked })}
                      className="h-4 w-4 rounded accent-white"
                    />
                  </label>
                </section>
              </div>
            )}
          </div>
        </div>

        {/* Footer: Template/Reset on Left, Cancel + Ok on Right */}
        <div className="flex items-center justify-between border-t border-[#222227] px-5 py-3">
          <div className="relative" ref={templateRef}>
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c32] bg-[#18181c] px-3 py-1.5 text-xs font-medium text-[#d1d4dc] transition-colors hover:border-[#3f3f46] hover:text-white"
            >
              <span>Template</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#8e929e]" />
            </button>

            {templateMenuOpen && (
              <div className="absolute bottom-10 left-0 z-50 w-48 rounded-lg border border-[#26262b] bg-[#1a1a1f] py-1 text-xs text-[#d1d4dc] shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setTheme('dark');
                    setTemplateMenuOpen(false);
                  }}
                  className="flex w-full items-center px-3 py-2 text-left hover:bg-[#26262d] hover:text-white"
                >
                  Apply Dark Defaults
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTheme('light');
                    setTemplateMenuOpen(false);
                  }}
                  className="flex w-full items-center px-3 py-2 text-left hover:bg-[#26262d] hover:text-white"
                >
                  Apply Light Defaults
                </button>
                <div className="my-1 h-px bg-[#26262b]" />
                <button
                  type="button"
                  onClick={() => {
                    resetSettings();
                    setTemplateMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-rose-400 hover:bg-[#26262d] hover:text-rose-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset All Settings</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-md border border-[#3a3a42] bg-transparent px-4 py-1.5 text-xs font-medium text-[#d1d4dc] transition-colors hover:bg-[#222227] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md bg-white px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-[#e5e7eb]"
            >
              Ok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
