import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, RefreshCw, Search, X } from 'lucide-react';
import type { Instrument, InstrumentCategory } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { useMarketStore } from '../../stores/useMarketStore';
import { useWatchlistStore } from '../../stores/useWatchlistStore';
import { InstrumentAvatar, OandaBadge } from '../icons/InstrumentIcons';

const CATEGORIES: Array<{ id: 'all' | InstrumentCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'forex', label: 'Forex' },
  { id: 'metals', label: 'Metals' },
  { id: 'indices', label: 'Indices' },
  { id: 'other', label: 'Other' },
];

const CURRENCY_NAMES: Record<string, string> = {
  USD: 'U.S. DOLLAR',
  EUR: 'EURO',
  GBP: 'BRITISH POUND',
  JPY: 'JAPANESE YEN',
  AUD: 'AUSTRALIAN DOLLAR',
  NZD: 'NEW ZEALAND DOLLAR',
  CAD: 'CANADIAN DOLLAR',
  CHF: 'SWISS FRANC',
  XAU: 'GOLD',
  XAG: 'SILVER',
};

function RedRibbonIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M2 2h12l-3.2 6L14 14H2V2z" />
    </svg>
  );
}

function formatCompactSymbol(inst: Instrument): string {
  if (inst.id === 'NAS100_USD') return 'NASDAQ';
  if (inst.id === 'SPX500_USD') return 'SP500';
  if (inst.aliases && inst.aliases.length > 0 && /^[A-Z0-9]+$/.test(inst.aliases[0])) {
    return inst.aliases[0];
  }
  return inst.displayName.replace(/\//g, '');
}

function formatSubtitle(inst: Instrument): string {
  if (inst.id === 'NAS100_USD') return 'US TECH 100';
  if (inst.id === 'SPX500_USD') return 'S&P 500';
  const baseName = CURRENCY_NAMES[inst.baseCurrency] ?? inst.baseCurrency;
  const quoteName = CURRENCY_NAMES[inst.quoteCurrency] ?? inst.quoteCurrency;
  if (inst.baseCurrency === 'XAU' || inst.baseCurrency === 'XAG') {
    return `${baseName} / ${quoteName}`;
  }
  return `${baseName} / ${quoteName}`;
}

export function InstrumentSearchModal() {
  const open = useChartStore((s) => s.searchModalOpen);
  const setOpen = useChartStore((s) => s.setSearchModalOpen);
  const activeInstrumentId = useChartStore((s) => s.instrumentId);
  const setInstrument = useChartStore((s) => s.setInstrument);

  const instruments = useMarketStore((s) => s.instruments);
  const instrumentsSource = useMarketStore((s) => s.instrumentsSource);
  const instrumentsLoading = useMarketStore((s) => s.instrumentsLoading);
  const instrumentsError = useMarketStore((s) => s.instrumentsError);
  const loadInstruments = useMarketStore((s) => s.loadInstruments);

  const watchlistIds = useWatchlistStore((s) => s.watchlistIds);
  const redlistIds = useWatchlistStore((s) => s.redlistIds);
  const addInstrument = useWatchlistStore((s) => s.addInstrument);
  const removeInstrument = useWatchlistStore((s) => s.removeInstrument);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | InstrumentCategory>('all');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return instruments.filter((inst) => {
      if (category !== 'all' && inst.category !== category) return false;
      if (!q) return true;
      const compact = formatCompactSymbol(inst);
      const subtitle = formatSubtitle(inst);
      const haystack = [
        inst.id,
        inst.displayName,
        compact,
        subtitle,
        inst.category,
        ...(inst.aliases ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [instruments, query, category]);

  if (!open) return null;

  const sourceLabel =
    instrumentsSource === 'oanda-live'
      ? 'OANDA Live'
      : instrumentsSource === 'oanda-practice'
        ? 'OANDA Practice'
        : 'Dev Mock';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-16 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Symbol Search"
      onClick={() => setOpen(false)}
    >
      <div
        data-testid="symbol-search-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[680px] overflow-hidden rounded-xl border border-[#26262b] bg-[#141416] text-[#d1d4dc] shadow-2xl"
      >
        {/* Top Search Input */}
        <div className="flex items-center gap-3 border-b border-[#222227] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#8e929e]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Symbol, name, or alias (e.g. EURUSD, XAUUSD, NASDAQ, SP500)..."
            className="flex-1 bg-transparent text-sm text-white placeholder-[#787b86] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void loadInstruments(true)}
            disabled={instrumentsLoading}
            title="Refresh instrument list from backend/OANDA"
            className="rounded-md p-1.5 text-[#8e929e] transition-colors hover:bg-[#222226] hover:text-white disabled:opacity-50"
            aria-label="Refresh instruments"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${instrumentsLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1.5 text-[#8e929e] transition-colors hover:bg-[#222226] hover:text-white"
            aria-label="Close symbol search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222227] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-full px-3 py-1 text-xs transition-colors ${
                    active
                      ? 'bg-white font-semibold text-black'
                      : 'bg-[#222226] font-medium text-[#d1d4dc] hover:bg-[#2c2c32] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-medium text-[#787b86]">
            {sourceLabel} ({instruments.length})
          </span>
        </div>

        {instrumentsError && (
          <div className="border-b border-rose-500/30 bg-rose-950/50 px-4 py-2 text-xs text-rose-300">
            {instrumentsError}
          </div>
        )}

        {/* Symbol List */}
        <div className="max-h-[420px] overflow-y-auto divide-y divide-[#1e1e22]">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[#787b86]">
              No matching symbols found.
            </div>
          ) : (
            filtered.map((inst) => {
              const isSelected = inst.id === activeInstrumentId;
              const inWatchlist = watchlistIds.includes(inst.id);
              const inRedlist = redlistIds.includes(inst.id);
              const compactName = formatCompactSymbol(inst);
              const subtitle = formatSubtitle(inst);

              return (
                <div
                  key={inst.id}
                  onClick={() => {
                    setInstrument(inst.id);
                    setOpen(false);
                  }}
                  className={`group flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#1e1e23]' : 'hover:bg-[#1a1a1f]'
                  }`}
                >
                  {/* Left: Flag / Asset Avatar + Symbol & Description */}
                  <div className="flex items-center gap-3 min-w-0">
                    <InstrumentAvatar inst={inst} />

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-white">
                          {compactName}
                        </span>
                        {inRedlist && (
                          <RedRibbonIcon className="h-3 w-3 shrink-0 text-rose-500" />
                        )}
                      </div>
                      <div className="truncate text-[11px] font-medium tracking-wide text-[#8e929e]">
                        {subtitle}
                      </div>
                    </div>
                  </div>

                  {/* Right: Direct Watchlist / Redlist Actions + OANDA Logo */}
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      data-testid={`search-add-watchlist-${inst.id}`}
                      title={inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      onClick={() =>
                        inWatchlist
                          ? removeInstrument(inst.id, 'watchlist')
                          : addInstrument(inst.id, 'watchlist')
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        inWatchlist
                          ? 'border-white/50 bg-white text-black'
                          : 'border-[#2c2c32] bg-[#1a1a1e] text-[#b2b5be] hover:border-[#4b4b55] hover:text-white'
                      }`}
                    >
                      {inWatchlist ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      <span>Watchlist</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`search-add-redlist-${inst.id}`}
                      title={inRedlist ? 'Remove from Redlist' : 'Add to Redlist'}
                      onClick={() =>
                        inRedlist
                          ? removeInstrument(inst.id, 'redlist')
                          : addInstrument(inst.id, 'redlist')
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        inRedlist
                          ? 'border-rose-500/60 bg-rose-500/20 text-rose-300'
                          : 'border-[#2c2c32] bg-[#1a1a1e] text-[#b2b5be] hover:border-rose-500/40 hover:text-rose-300'
                      }`}
                    >
                      <RedRibbonIcon className="h-3 w-3 text-rose-400" />
                      <span>Redlist</span>
                    </button>

                    <OandaBadge />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
