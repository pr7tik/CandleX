import type { DataSourceMode, Instrument, OhlcSnapshot, Timeframe } from '@charting/shared';

interface OhlcLegendProps {
  instrument: Instrument;
  timeframe: Timeframe;
  mode: DataSourceMode | null;
  hasError?: boolean;
  ohlc: OhlcSnapshot | null;
  bid?: number;
  ask?: number;
}

function ModeBadge({
  mode,
  hasError,
}: {
  mode: DataSourceMode | null;
  hasError?: boolean;
}) {
  if (mode === 'oanda-live') {
    return (
      <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-emerald-300">
        OANDA LIVE
      </span>
    );
  }
  if (mode === 'oanda-practice') {
    return (
      <span className="rounded border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-sky-300">
        OANDA PRACTICE
      </span>
    );
  }
  if (mode === 'mock-dev') {
    return (
      <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-amber-300">
        MOCK DEV (NO API KEY)
      </span>
    );
  }
  if (hasError) {
    return (
      <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-rose-300">
        API ERROR
      </span>
    );
  }
  return (
    <span className="rounded border border-[#2a2e39] bg-[#1e222d] px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-[#b2b5be]">
      CONNECTING...
    </span>
  );
}

export function OhlcLegend({
  instrument,
  timeframe,
  mode,
  hasError,
  ohlc,
  bid,
  ask,
}: OhlcLegendProps) {
  const p = instrument.displayPrecision;
  const isUp = ohlc ? ohlc.change >= 0 : true;
  const valueColor = isUp ? 'text-[#26a69a]' : 'text-[#ef5350]';

  return (
    <div className="pointer-events-none absolute top-2.5 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded bg-[#131722]/85 px-2.5 py-1.5 backdrop-blur-xs">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold tracking-tight text-[#d1d4dc]">
          {instrument.displayName}
        </span>
        <span className="text-xs text-[#787b86]">· {timeframe} ·</span>
        <ModeBadge mode={mode} hasError={hasError} />
      </div>

      {ohlc && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums">
          <span>
            <span className="text-[#787b86]">O </span>
            <span className={valueColor}>{ohlc.open.toFixed(p)}</span>
          </span>
          <span>
            <span className="text-[#787b86]">H </span>
            <span className={valueColor}>{ohlc.high.toFixed(p)}</span>
          </span>
          <span>
            <span className="text-[#787b86]">L </span>
            <span className={valueColor}>{ohlc.low.toFixed(p)}</span>
          </span>
          <span>
            <span className="text-[#787b86]">C </span>
            <span className={valueColor}>{ohlc.close.toFixed(p)}</span>
          </span>
          <span className={`font-medium ${valueColor}`}>
            {ohlc.change >= 0 ? '+' : ''}
            {ohlc.change.toFixed(p)} ({ohlc.changePercent >= 0 ? '+' : ''}
            {ohlc.changePercent.toFixed(2)}%)
          </span>
          <span className="text-[#787b86]">
            Tick Vol{' '}
            <span className="text-[#b2b5be]">
              {ohlc.volume.toLocaleString()}
            </span>
          </span>
        </div>
      )}

      {bid !== undefined && ask !== undefined && (
        <div className="flex items-center gap-2 border-l border-[#2a2e39] pl-2.5 text-[11px] tabular-nums">
          <span className="text-[#787b86]">
            Bid <span className="text-[#ef5350]">{bid.toFixed(p)}</span>
          </span>
          <span className="text-[#787b86]">
            Ask <span className="text-[#26a69a]">{ask.toFixed(p)}</span>
          </span>
        </div>
      )}
    </div>
  );
}