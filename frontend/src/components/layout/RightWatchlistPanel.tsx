import { useEffect, useState } from 'react';
import { GripVertical, Plus, Search, Trash2, X } from 'lucide-react';
import { marketWsClient } from '../../services/ws.client';
import { useChartStore } from '../../stores/chart.store';
import { useWatchlistStore } from '../../stores/watchlist.store';

export function RightWatchlistPanel() {
  const open = useChartStore((s) => s.rightSidebarOpen);
  const instruments = useChartStore((s) => s.instruments);
  const selectedInstrumentId = useChartStore((s) => s.selectedInstrumentId);
  const setInstrument = useChartStore((s) => s.setInstrument);

  const symbols = useWatchlistStore((s) => s.symbols);
  const quotes = useWatchlistStore((s) => s.quotes);
  const addSymbol = useWatchlistStore((s) => s.addSymbol);
  const removeSymbol = useWatchlistStore((s) => s.removeSymbol);
  const reorderSymbols = useWatchlistStore((s) => s.reorderSymbols);
  const hydrateAllBaselines = useWatchlistStore((s) => s.hydrateAllBaselines);
  const applyLiveTick = useWatchlistStore((s) => s.applyLiveTick);

  const [filter, setFilter] = useState('');
  const [addMode, setAddMode] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Fetch initial daily baselines and sync WebSocket tick subscriptions for watchlist
  useEffect(() => {
    void hydrateAllBaselines();
  }, [hydrateAllBaselines]);

  useEffect(() => {
    marketWsClient.setTickInstruments(symbols);
  }, [symbols]);

  useEffect(() => {
    const unsubscribe = marketWsClient.subscribe((msg) => {
      if (msg.type === 'tick') {
        applyLiveTick(msg.tick.instrument, msg.tick.mid);
      }
    });
    return unsubscribe;
  }, [applyLiveTick]);

  if (!open) return null;

  const instMap = new Map(instruments.map((i) => [i.id, i]));

  const visibleRows = symbols
    .map((id, index) => ({ id, index, inst: instMap.get(id) }))
    .filter((row) => {
      const q = filter.trim().toLowerCase();
      if (!q) return true;
      const name = row.inst?.displayName ?? row.id;
      const cat = row.inst?.category ?? '';
      return (
        name.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });

  const availableToAdd = instruments.filter((inst) => {
    if (symbols.includes(inst.id)) return false;
    const q = addQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      inst.displayName.toLowerCase().includes(q) ||
      inst.id.toLowerCase().includes(q) ||
      inst.description.toLowerCase().includes(q)
    );
  });

  return (
    <aside
      aria-label="Watchlist"
      className="flex w-72 shrink-0 flex-col border-l border-[#2a2e39] bg-[#1e222d] select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#2a2e39] px-3 py-2">
        <span className="text-xs font-semibold tracking-wide text-[#d1d4dc]">
          Watchlist ({symbols.length})
        </span>
        <button
          type="button"
          onClick={() => setAddMode((v) => !v)}
          title={addMode ? 'Close Symbol Adder' : 'Add Instrument to Watchlist'}
          className="flex h-6 items-center gap-1 rounded bg-[#2a2e39] px-2 text-[11px] font-medium text-[#d1d4dc] hover:bg-[#363c4a]"
        >
          {addMode ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          <span>{addMode ? 'Close' : 'Add'}</span>
        </button>
      </div>

      {/* Add Symbol Drawer */}
      {addMode && (
        <div className="border-b border-[#2a2e39] bg-[#131722]/70 p-2">
          <div className="mb-1.5 flex items-center gap-1.5 rounded border border-[#2a2e39] bg-[#131722] px-2 py-1">
            <Search className="h-3.5 w-3.5 text-[#787b86]" />
            <input
              type="text"
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              placeholder="Add OANDA symbol..."
              autoFocus
              className="w-full bg-transparent text-xs text-[#d1d4dc] placeholder-[#787b86] outline-none"
            />
          </div>
          <div className="max-h-40 overflow-y-auto">
            {availableToAdd.slice(0, 30).map((inst) => (
              <button
                key={inst.id}
                type="button"
                onClick={() => addSymbol(inst.id)}
                className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs text-[#d1d4dc] hover:bg-[#2a2e39]"
              >
                <span className="font-medium">{inst.displayName}</span>
                <span className="text-[10px] text-[#787b86]">{inst.category} +</span>
              </button>
            ))}
            {availableToAdd.length === 0 && (
              <div className="py-2 text-center text-[11px] text-[#787b86]">
                No more matching instruments
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filter current watchlist */}
      <div className="border-b border-[#2a2e39] p-2">
        <div className="flex items-center gap-1.5 rounded bg-[#131722] px-2 py-1">
          <Search className="h-3.5 w-3.5 text-[#787b86]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter watchlist..."
            className="w-full bg-transparent text-xs text-[#d1d4dc] placeholder-[#787b86] outline-none"
          />
        </div>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-[14px_1fr_auto_auto_18px] items-center gap-1.5 border-b border-[#2a2e39] px-2 py-1.5 text-[10px] font-medium tracking-wider text-[#787b86] uppercase">
        <span />
        <span>Symbol</span>
        <span className="text-right">Last</span>
        <span className="w-13 text-right">Chg%</span>
        <span />
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto">
        {visibleRows.map(({ id, index, inst }) => {
          const quote = quotes[id];
          const precision = inst?.displayPrecision ?? 5;
          const isSelected = id === selectedInstrumentId;
          const isPositive = (quote?.change ?? 0) >= 0;
          const colorCls = isPositive ? 'text-[#26a69a]' : 'text-[#ef5350]';

          return (
            <div
              key={id}
              draggable={filter.trim() === ''}
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) {
                  reorderSymbols(dragIndex, index);
                  setDragIndex(null);
                }
              }}
              onClick={() => setInstrument(id)}
              className={`group grid cursor-pointer grid-cols-[14px_1fr_auto_auto_18px] items-center gap-1.5 border-b border-[#2a2e39]/50 px-2 py-2 text-xs transition-colors tabular-nums ${
                isSelected
                  ? 'bg-[#2962ff]/15 text-white'
                  : 'text-[#d1d4dc] hover:bg-[#2a2e39]/60'
              }`}
            >
              <GripVertical className="h-3.5 w-3.5 cursor-grab text-[#4c525e] group-hover:text-[#787b86]" />

              <div className="min-w-0">
                <div className="truncate font-semibold">
                  {inst?.displayName ?? id.replace('_', '/')}
                </div>
                <div className="text-[10px] text-[#787b86]">
                  {inst?.category ?? 'MARKET'}
                </div>
              </div>

              <div className="text-right font-medium">
                {quote ? quote.lastPrice.toFixed(precision) : '—'}
              </div>

              <div className={`w-13 text-right font-medium ${colorCls}`}>
                {quote
                  ? `${isPositive ? '+' : ''}${quote.changePercent.toFixed(2)}%`
                  : '—'}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeSymbol(id);
                }}
                title="Remove from watchlist"
                className="flex h-5 w-5 items-center justify-center rounded text-[#787b86] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#ef5350]/20 hover:text-[#ef5350]"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}