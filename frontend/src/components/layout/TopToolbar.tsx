import { useState, useRef, useEffect } from 'react';
import {
  Activity,
  CandlestickChart,
  ChevronDown,
  LayoutGrid,
  PanelLeft,
  PanelRight,
  Save,
  Search,
  Settings,
} from 'lucide-react';
import { TIMEFRAMES, type ChartType } from '@charting/shared';
import { useChartStore } from '../../stores/chart.store';
import { useSettingsStore } from '../../stores/settings.store';

const CHART_TYPES: ReadonlyArray<{ id: ChartType; label: string }> = [
  { id: 'candlestick', label: 'Candles' },
  { id: 'bar', label: 'Bars' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'heikin_ashi', label: 'Heikin Ashi' },
];

export function TopToolbar() {
  const instruments = useChartStore((s) => s.instruments);
  const selectedInstrumentId = useChartStore((s) => s.selectedInstrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const chartType = useChartStore((s) => s.chartType);
  const leftSidebarOpen = useChartStore((s) => s.leftSidebarOpen);
  const rightSidebarOpen = useChartStore((s) => s.rightSidebarOpen);
  const activeIndicatorCount = useChartStore((s) => s.activeIndicatorIds.length);
  const instrument = useChartStore((s) => s.getSelectedInstrument());

  const setInstrument = useChartStore((s) => s.setInstrument);
  const setTimeframe = useChartStore((s) => s.setTimeframe);
  const setChartType = useChartStore((s) => s.setChartType);
  const toggleLeftSidebar = useChartStore((s) => s.toggleLeftSidebar);
  const toggleRightSidebar = useChartStore((s) => s.toggleRightSidebar);
  const setSettingsModalOpen = useSettingsStore((s) => s.setModalOpen);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredInstruments = instruments.filter((inst) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      inst.displayName.toLowerCase().includes(q) ||
      inst.id.toLowerCase().includes(q) ||
      inst.description.toLowerCase().includes(q) ||
      inst.category.toLowerCase().includes(q)
    );
  });

  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-[#2a2e39] bg-[#1e222d] px-2 select-none">
      <div className="flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={toggleLeftSidebar}
          title={leftSidebarOpen ? 'Collapse Drawing Toolbar' : 'Expand Drawing Toolbar'}
          className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
            leftSidebarOpen
              ? 'text-[#d1d4dc] hover:bg-[#2a2e39]'
              : 'text-[#787b86] hover:bg-[#2a2e39] hover:text-[#d1d4dc]'
          }`}
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 pr-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-[#2962ff] text-xs font-bold text-white">
            CF
          </div>
          <span className="hidden text-xs font-semibold tracking-wide text-[#d1d4dc] sm:inline">
            ChartFlow
          </span>
        </div>

        <div className="h-5 w-px bg-[#2a2e39]" />

        {/* Instrument Search Selector */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            className="flex h-7 items-center gap-1.5 rounded px-2 text-xs font-semibold text-[#d1d4dc] hover:bg-[#2a2e39]"
          >
            <Search className="h-3.5 w-3.5 text-[#787b86]" />
            <span>{instrument.displayName}</span>
            <span className="hidden rounded bg-[#2a2e39] px-1 py-0.5 text-[10px] font-normal text-[#9598a1] md:inline">
              {instrument.category}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#787b86]" />
          </button>

          {pickerOpen && (
            <div className="fixed top-11 left-12 z-50 w-72 rounded-md border border-[#2a2e39] bg-[#1e222d] shadow-xl">
              <div className="border-b border-[#2a2e39] p-2">
                <div className="flex items-center gap-2 rounded bg-[#131722] px-2 py-1.5">
                  <Search className="h-3.5 w-3.5 text-[#787b86]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Forex, Metals, Crypto..."
                    autoFocus
                    className="w-full bg-transparent text-xs text-[#d1d4dc] placeholder-[#787b86] outline-none"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto py-1">
                {filteredInstruments.map((inst) => {
                  const active = inst.id === selectedInstrumentId;
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => {
                        setInstrument(inst.id);
                        setPickerOpen(false);
                        setQuery('');
                      }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? 'bg-[#2962ff]/20 text-white'
                          : 'text-[#d1d4dc] hover:bg-[#2a2e39]'
                      }`}
                    >
                      <div>
                        <div className="font-semibold">{inst.displayName}</div>
                        <div className="text-[11px] text-[#787b86]">{inst.description}</div>
                      </div>
                      <span className="rounded bg-[#131722] px-1.5 py-0.5 text-[10px] text-[#9598a1]">
                        {inst.category}
                      </span>
                    </button>
                  );
                })}
                {filteredInstruments.length === 0 && (
                  <div className="px-3 py-4 text-center text-xs text-[#787b86]">
                    No matching instruments
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-[#2a2e39]" />

        {/* All 9 Timeframes */}
        <nav aria-label="Timeframes" className="flex items-center gap-0.5">
          {TIMEFRAMES.map((tf) => {
            const active = tf.id === timeframe;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                title={`${tf.label} (OANDA ${tf.oandaGranularity})`}
                className={`h-7 rounded px-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#2962ff]/20 text-[#2962ff]'
                    : 'text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </nav>

        <div className="h-5 w-px bg-[#2a2e39]" />

        {/* Chart Type Selector */}
        <div className="flex h-7 items-center gap-1 rounded px-1.5 text-xs text-[#d1d4dc] hover:bg-[#2a2e39]">
          <CandlestickChart className="h-3.5 w-3.5 text-[#26a69a]" />
          <select
            aria-label="Chart Type"
            value={chartType}
            onChange={(e) => setChartType(e.target.value as ChartType)}
            className="cursor-pointer bg-transparent text-xs text-[#d1d4dc] outline-none"
          >
            {CHART_TYPES.map((ct) => (
              <option key={ct.id} value={ct.id} className="bg-[#1e222d] text-[#d1d4dc]">
                {ct.label}
              </option>
            ))}
          </select>
        </div>

        <div className="h-5 w-px bg-[#2a2e39]" />

        {/* Indicators Button — Scheduled for Phase 6 */}
        <button
          type="button"
          disabled
          title="Custom Indicator Engine & Library — Scheduled for Phase 6 (0 indicators enabled by default)"
          className="flex h-7 cursor-not-allowed items-center gap-1.5 rounded px-2 text-xs text-[#787b86] opacity-75"
        >
          <Activity className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Indicators ({activeIndicatorCount})</span>
          <span className="rounded bg-[#2a2e39] px-1 text-[9px] text-[#9598a1]">P6</span>
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          title="Chart Settings & Themes"
          className="flex h-7 items-center gap-1 rounded px-2 text-xs text-[#d1d4dc] hover:bg-[#2a2e39]"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Settings</span>
        </button>

        <button
          type="button"
          disabled
          title="Saved Chart Layouts (PostgreSQL) — Scheduled for Phase 7"
          className="flex h-7 cursor-not-allowed items-center gap-1 rounded px-2 text-xs text-[#787b86] opacity-75"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <Save className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Layouts</span>
          <span className="rounded bg-[#2a2e39] px-1 text-[9px] text-[#9598a1]">P7</span>
        </button>

        <div className="mx-1 h-5 w-px bg-[#2a2e39]" />

        <button
          type="button"
          onClick={toggleRightSidebar}
          title={rightSidebarOpen ? 'Collapse Watchlist' : 'Expand Watchlist'}
          className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
            rightSidebarOpen
              ? 'text-[#d1d4dc] hover:bg-[#2a2e39]'
              : 'text-[#787b86] hover:bg-[#2a2e39] hover:text-[#d1d4dc]'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}