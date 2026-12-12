import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AreaChart,
  BarChart2,
  CandlestickChart,
  ChevronDown,
  Layers,
  MoreHorizontal,
  PanelRight,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { TIMEFRAMES, findInstrumentMeta, getTimeframeConfig, type ChartType } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { useMarketStore } from '../../stores/useMarketStore';
import { useReplayStore } from '../../stores/useReplayStore';
import { LayoutMenu } from '../auth/LayoutMenu';
import { ProfileMenu } from '../auth/ProfileMenu';

function ReplayToolbarIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.5 4.5 3 9l5.5 4.5V4.5Z" />
      <path d="M15 4.5 9.5 9l5.5 4.5V4.5Z" />
    </svg>
  );
}

const CHART_TYPE_OPTIONS: Array<{
  id: ChartType;
  label: string;
  Icon: typeof CandlestickChart;
}> = [
  { id: 'candlestick', label: 'Candlestick', Icon: CandlestickChart },
  { id: 'bar', label: 'OHLC Bars', Icon: BarChart2 },
  { id: 'line', label: 'Line', Icon: Activity },
  { id: 'area', label: 'Area', Icon: AreaChart },
  { id: 'heikin_ashi', label: 'Heikin Ashi', Icon: CandlestickChart },
];

export function TopToolbar() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const chartType = useChartStore((s) => s.chartType);
  const autoScale = useChartStore((s) => s.settings.autoScale);
  const rightSidebarOpen = useChartStore((s) => s.rightSidebarOpen);
  const setTimeframe = useChartStore((s) => s.setTimeframe);
  const setChartType = useChartStore((s) => s.setChartType);
  const toggleRightSidebar = useChartStore((s) => s.toggleRightSidebar);
  const setSearchModalOpen = useChartStore((s) => s.setSearchModalOpen);
  const setSettingsModalOpen = useChartStore((s) => s.setSettingsModalOpen);
  const toggleAutoScale = useChartStore((s) => s.toggleAutoScale);
  const resetChartView = useChartStore((s) => s.resetChartView);

  const replayActive = useReplayStore((s) => s.active);
  const startReplay = useReplayStore((s) => s.startReplay);
  const exitReplay = useReplayStore((s) => s.exitReplay);

  const activeIndicatorsCount = useIndicatorStore((s) => s.activeIndicators.length);
  const setIndicatorManagerOpen = useIndicatorStore((s) => s.setManagerModalOpen);

  const instruments = useMarketStore((s) => s.instruments);
  const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);

  const [chartTypeMenuOpen, setChartTypeMenuOpen] = useState(false);
  const [tfMenuOpen, setTfMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const menuRef = useRef<HTMLDivElement | null>(null);
  const tfMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!chartTypeMenuOpen && !tfMenuOpen && !mobileMoreOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (chartTypeMenuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setChartTypeMenuOpen(false);
      }
      if (tfMenuOpen && tfMenuRef.current && !tfMenuRef.current.contains(target)) {
        setTfMenuOpen(false);
      }
      if (mobileMoreOpen && mobileMoreRef.current && !mobileMoreRef.current.contains(target)) {
        setMobileMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [chartTypeMenuOpen, tfMenuOpen, mobileMoreOpen]);

  const activeTimeframeMeta = getTimeframeConfig(timeframe);

  const activeChartTypeMeta =
    CHART_TYPE_OPTIONS.find((opt) => opt.id === chartType) ?? CHART_TYPE_OPTIONS[0];
  const ActiveChartIcon = activeChartTypeMeta.Icon;

  return (
    <header className="h-12 shrink-0 border-b border-white/25 bg-black px-1.5 flex items-center justify-between gap-1 overflow-visible">
      {/* Left Cluster: Profile, Search Bar, Timeframes, Chart Type */}
      <div className="flex flex-1 items-center gap-1 sm:gap-1.5 min-[87.5rem]:gap-2 min-w-0">
        <div className="shrink-0">
          <ProfileMenu />
        </div>

        <div className="h-5 w-px bg-[#26262c] mx-0.5 min-[87.5rem]:mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          data-testid="instrument-search-trigger"
          title="Search instruments"
          className="group inline-flex h-8 min-w-0 shrink w-auto max-w-[132px] sm:w-[156px] sm:max-w-[156px] md:w-[184px] md:max-w-[184px] lg:w-[216px] lg:max-w-[216px] min-[87.5rem]:w-[250px] min-[87.5rem]:max-w-[250px] items-center justify-between gap-1.5 min-[87.5rem]:gap-2.5 rounded-[12px] sm:rounded-[14px] border border-white/15 bg-black px-2 md:px-2.5 min-[87.5rem]:px-3.5 text-xs sm:text-sm text-white transition-all hover:border-white/35 hover:bg-white/[0.06]"
        >
          <span className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-white/80 transition-transform group-hover:scale-110 group-hover:text-white" />
            <span className="font-semibold tracking-tight text-white truncate">
              {(meta?.displayName ?? instrumentId).replace(/\//g, '')}
            </span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="hidden md:inline-flex rounded-[10px] bg-white/10 px-1.5 min-[87.5rem]:px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/75 border border-white/15">
              {meta?.category ?? 'fx'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/50 group-hover:text-white transition-colors" />
          </span>
        </button>

        <div className="hidden sm:block h-5 w-px bg-[#26262c] mx-0.5 shrink-0" />

        {/* Compact Timeframe Dropdown for mobile / narrow desktop (< xl) */}
        <div className="relative xl:hidden shrink-0" ref={tfMenuRef}>
          <button
            type="button"
            onClick={() => setTfMenuOpen((prev) => !prev)}
            data-testid="timeframe-mobile-trigger"
            title={`Timeframe: ${activeTimeframeMeta.label}`}
            className="inline-flex h-8 items-center gap-0.5 whitespace-nowrap rounded-md px-2 text-xs font-semibold text-white bg-[#18181d] hover:bg-[#24242b] transition-colors"
          >
            <span>{activeTimeframeMeta.label}</span>
            <ChevronDown className="h-3 w-3 shrink-0 text-[#8e929e]" />
          </button>

          {tfMenuOpen && (
            <div className="absolute left-0 top-9 z-40 grid w-44 grid-cols-3 gap-1 rounded-md border border-[#242429] bg-[#0b0b0d] p-1.5 shadow-2xl">
              {TIMEFRAMES.map((tf) => {
                const active = tf.id === timeframe;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => {
                      setTimeframe(tf.id);
                      setTfMenuOpen(false);
                    }}
                    className={`rounded px-2 py-1.5 text-xs transition-colors ${
                      active
                        ? 'bg-[#24242b] font-semibold text-white'
                        : 'text-[#b2b5be] hover:bg-[#16161a] hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 9 Supported Timeframes (desktop >= xl) */}
        <nav aria-label="Timeframes" className="hidden xl:flex items-center gap-0 w-max shrink-0">
          {TIMEFRAMES.map((tf) => {
            const active = tf.id === timeframe;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                title={`${tf.label} (OANDA ${tf.granularity})`}
                className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-1 text-sm text-white transition-colors ${
                  active
                    ? 'bg-[#24242b] font-semibold'
                    : 'font-medium hover:bg-[#16161a]'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden xl:block h-5 w-px bg-[#26262c] mx-0.5 shrink-0" />

        {/* Chart Type Selector */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setChartTypeMenuOpen((prev) => !prev)}
            data-testid="chart-type-trigger"
            title={`Chart Type: ${activeChartTypeMeta.label}`}
            className="inline-flex h-8 items-center justify-center gap-0.5 sm:gap-1 whitespace-nowrap rounded-md px-1.5 text-sm font-medium text-[#e5e7eb] transition-colors hover:bg-[#16161a]"
          >
            <ActiveChartIcon className="h-4 w-4 shrink-0 text-[#a3a6b0]" />
            <span className="hidden lg:inline">{activeChartTypeMeta.label}</span>
            <ChevronDown className="hidden sm:inline h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#8e929e]" />
          </button>

          {chartTypeMenuOpen && (
            <div className="absolute left-0 top-9 z-40 w-44 rounded-md border border-[#242429] bg-[#0b0b0d] py-1 shadow-2xl">
              {CHART_TYPE_OPTIONS.map((opt) => {
                const OptIcon = opt.Icon;
                const active = opt.id === chartType;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setChartType(opt.id);
                      setChartTypeMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'bg-[#1c1c21] text-white font-medium'
                        : 'text-[#b2b5be] hover:bg-[#16161a] hover:text-white'
                    }`}
                  >
                    <OptIcon className="h-4 w-4" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Cluster: Scale controls, Phase-gated modules, Settings, Right Sidebar */}
      <div className="flex items-center gap-0.5 shrink-0">
        {!isMobile && (
          <>
            <button
              type="button"
              onClick={toggleAutoScale}
              title="Toggle auto-fit right price scale"
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-sm transition-colors shrink-0 ${
                autoScale
                  ? 'bg-[#24242b] text-white font-medium'
                  : 'text-[#a3a6b0] hover:bg-[#16161a] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span className="hidden min-[87.5rem]:inline">Auto Scale</span>
            </button>

            <button
              type="button"
              onClick={resetChartView}
              title="Reset price and time scales"
              className="inline-flex items-center justify-center rounded-md p-1 text-[#a3a6b0] hover:bg-[#16161a] hover:text-white shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <div className="h-5 w-px bg-[#26262c] mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => (replayActive ? exitReplay() : startReplay())}
              data-testid="bar-replay-trigger"
              title={replayActive ? 'Exit Bar Replay' : 'Start Bar Replay (choose start candle & play at 1x = 1 bar/sec)'}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-sm font-medium transition-colors shrink-0 ${
                replayActive
                  ? 'bg-[#24242b] text-white'
                  : 'text-[#d1d4dc] hover:bg-[#16161a] hover:text-white'
              }`}
            >
              <ReplayToolbarIcon className="h-[18px] w-[18px] shrink-0" />
              <span className="hidden lg:inline">Replay</span>
            </button>

            <div className="h-5 w-px bg-[#26262c] mx-0.5 shrink-0" />
          </>
        )}

        {/* Mobile overflow menu for Auto Scale, Reset View, Bar Replay (< sm) */}
        {isMobile && (
          <div className="relative" ref={mobileMoreRef}>
            <button
              type="button"
              onClick={() => setMobileMoreOpen((prev) => !prev)}
              title="More chart controls"
              aria-label="More chart controls"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                mobileMoreOpen || replayActive
                  ? 'bg-[#24242b] text-white'
                  : 'text-[#a3a6b0] hover:bg-[#16161a] hover:text-white'
              }`}
            >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {mobileMoreOpen && (
            <div className="absolute right-0 top-9 z-40 w-44 rounded-md border border-[#242429] bg-[#0b0b0d] py-1 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  toggleAutoScale();
                  setMobileMoreOpen(false);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#d1d4dc] hover:bg-[#16161a] hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Auto Scale
                </span>
                <span className={`text-[10px] font-semibold ${autoScale ? 'text-emerald-400' : 'text-[#787b86]'}`}>
                  {autoScale ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetChartView();
                  setMobileMoreOpen(false);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#d1d4dc] hover:bg-[#16161a] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Chart View
              </button>
              <button
                type="button"
                onClick={() => {
                  if (replayActive) exitReplay();
                  else startReplay();
                  setMobileMoreOpen(false);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#d1d4dc] hover:bg-[#16161a] hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <ReplayToolbarIcon className="h-3.5 w-3.5" />
                  Bar Replay
                </span>
                {replayActive && (
                  <span className="text-[10px] font-semibold text-blue-400">ON</span>
                )}
              </button>
            </div>
          )}
        </div>
        )}

        <button
          type="button"
          onClick={() => setIndicatorManagerOpen(true)}
          data-testid="indicators-trigger"
          title="Indicators & Custom TypeScript/JS Scripts"
          className={`inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 text-sm font-medium transition-colors shrink-0 ${
            activeIndicatorsCount > 0
              ? 'bg-[#24242b] text-white'
              : 'text-[#d1d4dc] hover:bg-[#16161a] hover:text-white'
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span className="hidden lg:inline">Indicators</span>
          {activeIndicatorsCount > 0 && (
            <span className="rounded bg-[#2a2a32] px-1 text-[10px] sm:px-1.5 sm:text-[11px] font-semibold text-white">
              {activeIndicatorsCount}
            </span>
          )}
        </button>

        <LayoutMenu />

        {!isMobile && (
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            data-testid="chart-settings-trigger"
            title="Chart Appearance Settings (Canvas background & candle colors)"
            className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 text-sm font-medium text-[#d1d4dc] transition-colors hover:bg-[#16161a] hover:text-white shrink-0"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span className="hidden min-[87.5rem]:inline">Settings</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleRightSidebar}
          title={rightSidebarOpen ? 'Collapse watchlist sidebar' : 'Expand watchlist sidebar'}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors shrink-0 ${
            rightSidebarOpen
              ? 'text-[#c4c7d0] hover:bg-[#18181d] hover:text-white'
              : 'text-[#787b86] hover:bg-[#18181d] hover:text-white'
          }`}
          aria-label="Toggle right sidebar"
        >
          <PanelRight className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
