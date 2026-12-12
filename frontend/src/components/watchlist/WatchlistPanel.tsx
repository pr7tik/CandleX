import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Columns2,
  Flag,
  GripVertical,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { findInstrumentMeta, type Instrument } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { selectInstrumentMarketClosed, useMarketStore } from '../../stores/useMarketStore';
import { useWatchlistStore } from '../../stores/useWatchlistStore';
import { InstrumentAvatar } from '../icons/InstrumentIcons';

function RedRibbonIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M2 2h12l-3.2 6L14 14H2V2z" />
    </svg>
  );
}

const ASSET_FULL_NAMES: Record<string, string> = {
  USD: 'U.S. Dollar',
  EUR: 'Euro',
  GBP: 'British Pound',
  JPY: 'Japanese Yen',
  AUD: 'Australian Dollar',
  NZD: 'New Zealand Dollar',
  CAD: 'Canadian Dollar',
  CHF: 'Swiss Franc',
  XAU: 'Gold Spot',
  XAG: 'Silver Spot',
};

function formatDetailSubtitle(meta: Instrument | undefined, fallbackId: string): string {
  if (!meta) return fallbackId;
  if (meta.id === 'NAS100_USD') return 'US Tech 100 · OANDA';
  if (meta.id === 'SPX500_USD') return 'S&P 500 · OANDA';
  const base = ASSET_FULL_NAMES[meta.baseCurrency] ?? meta.baseCurrency;
  const quote = ASSET_FULL_NAMES[meta.quoteCurrency] ?? meta.quoteCurrency;
  return `${base} / ${quote} · OANDA`;
}

function formatDetailCategory(meta: Instrument | undefined): string {
  if (!meta) return 'Market';
  if (meta.category === 'forex') return 'Forex · FX';
  if (meta.category === 'metals') return 'Commodity · CFD';
  if (meta.category === 'indices') return 'Index · CFD';
  if (meta.category === 'crypto') return 'Crypto · Spot';
  return `${meta.category} · OANDA`;
}

function splitTradingViewPrice(
  price: number,
  precision: number,
): { lead: string; accent: string; pipette: string } {
  const formatted = price.toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
  if (precision >= 3 && formatted.length > 4) {
    const pipette = formatted.slice(-1);
    const body = formatted.slice(0, -1);
    const accentLen = Math.min(4, Math.max(2, body.length - 1));
    return {
      lead: body.slice(0, body.length - accentLen),
      accent: body.slice(body.length - accentLen),
      pipette,
    };
  }
  const splitIdx = Math.max(0, formatted.length - 3);
  return {
    lead: formatted.slice(0, splitIdx),
    accent: formatted.slice(splitIdx),
    pipette: '',
  };
}

function formatCompactSymbol(id: string, displayName: string, aliases: readonly string[]): string {
  if (id === 'NAS100_USD') return 'NASDAQ';
  if (id === 'SPX500_USD') return 'SP500';
  if (aliases.length > 0 && /^[A-Z0-9]+$/.test(aliases[0])) {
    return aliases[0];
  }
  return displayName.replace('/', '');
}

export function WatchlistPanel({ isMobileOverlay = false }: { isMobileOverlay?: boolean } = {}) {
  const activeInstrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const setInstrument = useChartStore((s) => s.setInstrument);
  const setSearchModalOpen = useChartStore((s) => s.setSearchModalOpen);

  const instruments = useMarketStore((s) => s.instruments);
  const candles = useMarketStore((s) => s.candles);
  const latestQuote = useMarketStore((s) => s.latestQuote);
  const dataSource = useMarketStore((s) => s.dataSource);
  const watchlistQuotes = useMarketStore((s) => s.watchlistQuotes);
  const watchlistQuotesSource = useMarketStore((s) => s.watchlistQuotesSource);
  const oandaStreamStatus = useMarketStore((s) => s.oandaStreamStatus);

  const activeList = useWatchlistStore((s) => s.activeList);
  const watchlistIds = useWatchlistStore((s) => s.watchlistIds);
  const redlistIds = useWatchlistStore((s) => s.redlistIds);
  const filterQuery = useWatchlistStore((s) => s.filterQuery);
  const symbolsOnly = useWatchlistStore((s) => s.symbolsOnly);
  const setActiveList = useWatchlistStore((s) => s.setActiveList);
  const setFilterQuery = useWatchlistStore((s) => s.setFilterQuery);
  const toggleSymbolsOnly = useWatchlistStore((s) => s.toggleSymbolsOnly);
  const removeInstrument = useWatchlistStore((s) => s.removeInstrument);
  const moveInstrument = useWatchlistStore((s) => s.moveInstrument);
  const reorderInstrument = useWatchlistStore((s) => s.reorderInstrument);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const rawIds = activeList === 'watchlist' ? watchlistIds : redlistIds;
  const isMockMode = watchlistQuotesSource === 'mock';
  const canDrag = filterQuery.trim().length === 0;

  const rows = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return rawIds
      .map((id, sourceIndex) => {
        const meta = instruments.find((i) => i.id === id) ?? findInstrumentMeta(id);
        const displayName = meta?.displayName ?? id;
        const aliases = meta?.aliases ?? [];
        const precision = meta?.displayPrecision ?? 5;
        const quote = watchlistQuotes[id] ?? null;

        return {
          id,
          sourceIndex,
          displayName,
          compactName: formatCompactSymbol(id, displayName, aliases),
          aliases,
          precision,
          price: quote?.price ?? null,
          change: quote?.change ?? null,
          changePercent: quote?.changePercent ?? null,
          flashDirection: quote?.flashDirection ?? null,
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.id.toLowerCase().includes(q) ||
          row.displayName.toLowerCase().includes(q) ||
          row.compactName.toLowerCase().includes(q) ||
          row.aliases.some((a) => a.toLowerCase().includes(q))
        );
      });
  }, [rawIds, filterQuery, instruments, watchlistQuotes]);

  const marketClosed = selectInstrumentMarketClosed(
    { instruments, dataSource, latestQuote, watchlistQuotes, candles },
    activeInstrumentId,
    timeframe,
  );

  const footerText = isMockMode
    ? 'Dev mock baseline · Configure OANDA keys in .env'
    : marketClosed
      ? 'Market closed · Showing last OANDA session close'
      : oandaStreamStatus === 'connected'
        ? 'Live OANDA pricing stream active'
        : 'OANDA daily baseline · awaiting live stream';

  const activeMeta: Instrument = useMemo(() => {
    const found =
      instruments.find((i) => i.id === activeInstrumentId) ?? findInstrumentMeta(activeInstrumentId);
    if (found) return found;
    return {
      id: activeInstrumentId,
      displayName: activeInstrumentId.replace('_', '/'),
      category: 'forex',
      baseCurrency: activeInstrumentId.split('_')[0] ?? activeInstrumentId,
      quoteCurrency: activeInstrumentId.split('_')[1] ?? 'USD',
      pipLocation: -4,
      displayPrecision: 5,
    };
  }, [instruments, activeInstrumentId]);

  const activeCompactSymbol = formatCompactSymbol(
    activeMeta.id,
    activeMeta.displayName,
    activeMeta.aliases ?? [],
  );
  const activeQuote = watchlistQuotes[activeInstrumentId] ?? null;
  const lastCandle = candles[candles.length - 1] ?? null;
  const prevCandle = candles.length > 1 ? candles[candles.length - 2] : null;
  const detailPrice =
    latestQuote?.instrument === activeInstrumentId
      ? latestQuote.mid
      : activeQuote?.price ?? lastCandle?.close ?? null;
  const detailChange =
    activeQuote?.change ??
    (lastCandle && prevCandle ? lastCandle.close - prevCandle.close : null);
  const detailChangePct =
    activeQuote?.changePercent ??
    (detailChange !== null && prevCandle && prevCandle.close !== 0
      ? (detailChange / prevCandle.close) * 100
      : null);
  const detailPositive = (detailChange ?? 0) >= 0;
  const detailPriceParts =
    detailPrice !== null ? splitTradingViewPrice(detailPrice, activeMeta.displayPrecision) : null;
  const detailAccentColor = detailPositive ? 'text-emerald-400' : 'text-rose-400';

  return (
    <div
      className={`flex h-full flex-col text-[#d1d4dc] ${
        isMobileOverlay ? 'bg-transparent' : 'bg-black'
      }`}
    >
      {/* Header: Watchlist / Redlist Switcher + Symbols-Only Toggle + Add */}
      {symbolsOnly ? (
        <div className="border-b border-white/20 px-3 py-2.5 space-y-2.5">
          <div className="flex min-w-0 flex-nowrap items-center justify-between gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {activeList === 'redlist' ? (
                <RedRibbonIcon className="h-4 w-4 shrink-0 text-rose-500" />
              ) : (
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#4b4b55] text-[10px] font-bold text-white">
                  W
                </span>
              )}
              <span
                title={activeList === 'redlist' ? 'Red list' : 'Watchlist'}
                className="min-w-0 truncate whitespace-nowrap text-sm font-bold leading-5 tracking-tight text-white"
              >
                {activeList === 'redlist' ? 'Red list' : 'Watchlist'}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={toggleSymbolsOnly}
                title="Show full table (Last, Chg, Chg %)"
                aria-label="Show full table"
                className="inline-flex shrink-0 items-center justify-center rounded-md p-1 text-white bg-[#1c1c21] hover:bg-[#26262d]"
              >
                <Columns2 className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                title="Add instrument"
                className="inline-flex shrink-0 items-center justify-center rounded-md p-1 text-[#c4c7d0] hover:bg-[#16161a] hover:text-white"
              >
                <Plus className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveList('watchlist')}
              title={`Watchlist (${watchlistIds.length})`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                activeList === 'watchlist'
                  ? 'border-white bg-white text-black'
                  : 'border-[#3a3a42] text-[#a3a6b0] hover:border-[#63666f] hover:text-white'
              }`}
            >
              W
            </button>
            <button
              type="button"
              onClick={() => setActiveList('redlist')}
              title={`Red list (${redlistIds.length})`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                activeList === 'redlist'
                  ? 'border-rose-400 bg-white text-rose-500'
                  : 'border-[#3a3a42] text-rose-400 hover:border-rose-500/60'
              }`}
            >
              <RedRibbonIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between border-b border-white/20 px-2 py-1.5 gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => setActiveList('watchlist')}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                activeList === 'watchlist'
                  ? 'bg-[#18181c] text-white'
                  : 'text-[#787b86] hover:text-[#d1d4dc]'
              }`}
            >
              Watchlist ({watchlistIds.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveList('redlist')}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                activeList === 'redlist'
                  ? 'bg-rose-500/15 text-rose-300'
                  : 'text-[#787b86] hover:text-[#d1d4dc]'
              }`}
            >
              <Flag className="h-3 w-3 text-rose-400" />
              Redlist ({redlistIds.length})
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={toggleSymbolsOnly}
              title="Show symbols only (compact view)"
              aria-label="Show symbols only"
              data-testid="watchlist-symbols-only-toggle"
              className="rounded p-1 text-[#9ca3af] hover:bg-[#16161a] hover:text-white"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              title="Add instrument to Watchlist or Redlist"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#9ca3af] hover:bg-[#16161a] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Filter (hidden or ultra-compact in symbolsOnly? Keep compact in both!) */}
      {!symbolsOnly && (
        <div className="border-b border-[#161619] px-2 py-1.5">
          <div
            className={`flex items-center gap-1.5 rounded border px-2 py-1 ${
              isMobileOverlay
                ? 'border-white/15 bg-black/25'
                : 'border-[#1f1f24] bg-[#08080a]'
            }`}
          >
            <Search className="h-3 w-3 text-[#63666f]" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter list..."
              className="w-full bg-transparent text-[11px] text-[#e5e7eb] placeholder-[#555760] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Table Header */}
      {symbolsOnly ? (
        <div className="border-b border-white/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ca3af]">
          Symbol
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 border-b border-white/15 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ca3af]">
          <span>Symbol</span>
          <span className="text-right">{isMockMode ? 'Last (Mock)' : 'Last'}</span>
          <span className="w-12 text-right">Chg</span>
          <span className="w-13 text-right">Chg %</span>
        </div>
      )}

      {/* Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/10">
        {rows.length === 0 ? (
          <div className="px-3 py-6 text-center text-[11px] text-[#63666f]">
            No instruments in {activeList}. Click + to browse instruments.
          </div>
        ) : (
          rows.map((row) => {
            const isSelected = row.id === activeInstrumentId;
            const isUp = (row.change ?? 0) >= 0;
            const isDragTarget = dragOverIdx === row.sourceIndex && draggedIdx !== row.sourceIndex;

            const priceDirectionBg =
              row.flashDirection === 'up'
                ? 'text-emerald-300'
                : row.flashDirection === 'down'
                  ? 'text-rose-300'
                  : 'text-[#d1d4dc]';

            if (symbolsOnly) {
              return (
                <div
                  key={row.id}
                  draggable={canDrag}
                  onDragStart={() => setDraggedIdx(row.sourceIndex)}
                  onDragOver={(e) => {
                    if (!canDrag) return;
                    e.preventDefault();
                    if (dragOverIdx !== row.sourceIndex) {
                      setDragOverIdx(row.sourceIndex);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === row.sourceIndex) {
                      setDragOverIdx(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (canDrag && draggedIdx !== null) {
                      reorderInstrument(draggedIdx, row.sourceIndex, activeList);
                    }
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => setInstrument(row.id)}
                  className={`group flex items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? isMobileOverlay
                        ? 'bg-white/12 border-l-2 border-l-white'
                        : 'bg-[#16161b] border-l-2 border-l-white'
                      : isMobileOverlay
                        ? 'hover:bg-white/6 border-l-2 border-l-transparent'
                        : 'hover:bg-[#0e0e11] border-l-2 border-l-transparent'
                  } ${isDragTarget ? 'border-t-2 border-t-white' : ''}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {activeList === 'redlist' && (
                      <RedRibbonIcon className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                    )}
                    <span className="truncate font-semibold tracking-tight text-white">
                      {row.compactName}
                    </span>
                  </div>

                  <button
                    type="button"
                    title={`Remove from ${activeList}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeInstrument(row.id, activeList);
                    }}
                    className="hidden group-hover:inline-flex rounded p-1 text-[#787b86] hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={row.id}
                draggable={canDrag}
                onDragStart={() => setDraggedIdx(row.sourceIndex)}
                onDragOver={(e) => {
                  if (!canDrag) return;
                  e.preventDefault();
                  if (dragOverIdx !== row.sourceIndex) {
                    setDragOverIdx(row.sourceIndex);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverIdx === row.sourceIndex) {
                    setDragOverIdx(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (canDrag && draggedIdx !== null) {
                    reorderInstrument(draggedIdx, row.sourceIndex, activeList);
                  }
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onClick={() => setInstrument(row.id)}
                className={`group grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? isMobileOverlay
                      ? 'bg-white/12 border-l-2 border-l-[#e5e7eb]'
                      : 'bg-[#141418] border-l-2 border-l-[#e5e7eb]'
                    : isMobileOverlay
                      ? 'hover:bg-white/6 border-l-2 border-l-transparent'
                      : 'hover:bg-[#0e0e11] border-l-2 border-l-transparent'
                } ${isDragTarget ? 'border-t-2 border-t-[#e5e7eb]' : ''}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    {canDrag && (
                      <GripVertical className="h-3 w-3 shrink-0 text-[#4b4b55] opacity-0 group-hover:opacity-100 cursor-grab" />
                    )}
                    {activeList === 'redlist' && (
                      <RedRibbonIcon className="h-3 w-3 shrink-0 text-rose-500" />
                    )}
                    <span className="truncate font-medium text-[#e5e7eb]">
                      {row.displayName}
                    </span>
                  </div>
                  <div className="hidden group-hover:flex items-center gap-1 pt-0.5 pl-4">
                    <button
                      type="button"
                      disabled={row.sourceIndex === 0}
                      title="Move up"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveInstrument(row.id, activeList, 'up');
                      }}
                      className="rounded p-0.5 text-[#787b86] hover:bg-[#1c1c21] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={row.sourceIndex === rawIds.length - 1}
                      title="Move down"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveInstrument(row.id, activeList, 'down');
                      }}
                      className="rounded p-0.5 text-[#787b86] hover:bg-[#1c1c21] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      title={`Remove from ${activeList}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeInstrument(row.id, activeList);
                      }}
                      className="rounded p-0.5 text-[#787b86] hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>

                <span className={`font-mono-num text-[11px] text-right ${priceDirectionBg}`}>
                  {row.price !== null ? row.price.toFixed(row.precision) : '—'}
                </span>

                <span
                  className={`w-12 truncate font-mono-num text-[11px] text-right ${
                    row.change === null
                      ? 'text-[#63666f]'
                      : isUp
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                  }`}
                >
                  {row.change !== null
                    ? `${isUp ? '+' : ''}${row.change.toFixed(Math.min(row.precision, 4))}`
                    : '—'}
                </span>

                <span
                  className={`w-13 font-mono-num text-[11px] text-right font-medium ${
                    row.changePercent === null
                      ? 'text-[#63666f]'
                      : isUp
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                  }`}
                >
                  {row.changePercent !== null
                    ? `${isUp ? '+' : ''}${row.changePercent.toFixed(2)}%`
                    : '—'}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Instrument Details Card */}
      <div
        data-testid="bottom-instrument-details"
        className={`shrink-0 border-t space-y-2 ${
          isMobileOverlay
            ? 'border-white/15 bg-white/[0.03] px-2.5 py-2.5'
            : 'border-white/25 bg-black px-3.5 py-3'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            title="Switch symbol"
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
          >
            <InstrumentAvatar inst={activeMeta} />
            <span className="truncate text-base font-bold tracking-tight text-white">
              {activeCompactSymbol}
            </span>
          </button>
          {!symbolsOnly && (
            <span className="text-[11px] font-medium text-[#787b86] shrink-0">
              {dataSource === 'mock' ? 'Mock' : 'OANDA'}
            </span>
          )}
        </div>

        <div className="space-y-0.5 leading-snug">
          <div className="truncate text-xs font-medium text-[#c4c7d0]">
            {formatDetailSubtitle(activeMeta, activeInstrumentId)}
          </div>
          <div className="truncate text-[11px] text-[#8e929e]">
            {formatDetailCategory(activeMeta)}
          </div>
        </div>

        {detailPriceParts ? (
          <div className="pt-0.5 space-y-1">
            <div className="flex items-baseline gap-1.5 font-mono-num leading-none">
              <span
                className={
                  isMobileOverlay && symbolsOnly
                    ? 'text-[20px] font-bold tracking-tight'
                    : symbolsOnly
                      ? 'text-[24px] font-bold tracking-tight'
                      : 'text-[28px] font-bold tracking-tight'
                }
              >
                <span className="text-white">{detailPriceParts.lead}</span>
                <span className={detailAccentColor}>{detailPriceParts.accent}</span>
                {detailPriceParts.pipette && (
                  <sup className={`text-[13px] font-semibold ml-[1px] ${detailAccentColor}`}>
                    {detailPriceParts.pipette}
                  </sup>
                )}
              </span>
              <span className="text-xs font-medium text-[#8e929e]">
                {activeMeta.quoteCurrency}
              </span>
            </div>

            {detailChange !== null && detailChangePct !== null && (
              <div
                className={`flex items-center gap-2.5 font-mono-num text-[13px] font-semibold ${detailAccentColor}`}
              >
                <span>
                  {detailPositive ? '+' : ''}
                  {detailChange.toFixed(Math.min(activeMeta.displayPrecision, 5))}
                </span>
                <span>
                  {detailPositive ? '+' : ''}
                  {detailChangePct.toFixed(2)}%
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="font-mono-num text-base text-[#63666f]">—</div>
        )}

        <div className="flex items-center gap-2 pt-0.5 text-xs font-medium">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              dataSource === 'mock'
                ? 'bg-amber-400'
                : marketClosed
                  ? 'bg-rose-400'
                  : oandaStreamStatus === 'connected'
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
            }`}
          />
          <span
            className={
              dataSource === 'mock'
                ? 'text-amber-400'
                : marketClosed
                  ? 'text-rose-400'
                  : oandaStreamStatus === 'connected'
                    ? 'text-emerald-400'
                    : 'text-[#8e929e]'
            }
          >
            {dataSource === 'mock'
              ? 'Dev mock market'
              : marketClosed
                ? 'Market closed'
                : oandaStreamStatus === 'connected'
                  ? 'Market open'
                  : 'OANDA connected'}
          </span>
        </div>
      </div>

      {/* Footer note */}
      {!symbolsOnly && (
        <div className="border-t border-[#1c1c1f] px-2.5 py-1 text-[10px] text-[#63666f]">
          {footerText}
        </div>
      )}
    </div>
  );
}
