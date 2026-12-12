import { useMemo } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import {
  findInstrumentMeta,
  getTimeframeConfig,
  type MarketDataSource,
  type OandaStreamStatus,
} from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { selectInstrumentMarketClosed, useMarketStore } from '../../stores/useMarketStore';
import { getVisibleCandlesForReplay, useReplayStore } from '../../stores/useReplayStore';
import { IndicatorLegend } from '../indicators/IndicatorLegend';

function SourceBadge({
  source,
  streamStatus,
  marketClosed,
}: {
  source: MarketDataSource;
  streamStatus: OandaStreamStatus;
  marketClosed: boolean;
}) {
  if (source === 'oanda-live' || source === 'oanda-practice') {
    const isLive = streamStatus === 'connected' && !marketClosed;
    const envLabel = source === 'oanda-live' ? 'OANDA LIVE' : 'OANDA PRACTICE';
    return (
      <span
        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium border ${
          source === 'oanda-live'
            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
            : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
        }`}
      >
        {marketClosed ? (
          <span className="h-1.5 w-1.5 rounded-full bg-rose-400" title="Market Closed" />
        ) : (
          isLive && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="Streaming Live" />
          )
        )}
        {envLabel}
      </span>
    );
  }
  return (
    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-400 border border-amber-500/30">
      DEV MOCK
    </span>
  );
}

export function OhlcHud() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const theme = useChartStore((s) => s.settings.theme);
  const cleanChart = useChartStore((s) => s.settings.cleanChart ?? false);

  const instruments = useMarketStore((s) => s.instruments);
  const fullCandles = useMarketStore((s) => s.candles);
  const latestQuote = useMarketStore((s) => s.latestQuote);
  const hoveredCandle = useMarketStore((s) => s.hoveredCandle);
  const hoveredPrevClose = useMarketStore((s) => s.hoveredPrevClose);
  const dataSource = useMarketStore((s) => s.dataSource);
  const watchlistQuotes = useMarketStore((s) => s.watchlistQuotes);
  const oandaStreamStatus = useMarketStore((s) => s.oandaStreamStatus);
  const candlesLoading = useMarketStore((s) => s.candlesLoading);
  const candlesError = useMarketStore((s) => s.candlesError);
  const loadHistoricalCandles = useMarketStore((s) => s.loadHistoricalCandles);

  const replayActive = useReplayStore((s) => s.active);
  const replaySelecting = useReplayStore((s) => s.selecting);
  const replayCutTime = useReplayStore((s) => s.cutTime);
  const isReplayCut = replayActive && !replaySelecting && replayCutTime !== null;

  const candles = useMemo(
    () => getVisibleCandlesForReplay(fullCandles, replayActive, replayCutTime, replaySelecting),
    [fullCandles, replayActive, replayCutTime, replaySelecting],
  );

  const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
  const precision = meta?.displayPrecision ?? 5;
  const tfConfig = getTimeframeConfig(timeframe);
  const marketClosed = selectInstrumentMarketClosed(
    { instruments, dataSource, latestQuote, watchlistQuotes, candles: fullCandles },
    instrumentId,
    timeframe,
  );

  const validHoveredCandle =
    hoveredCandle && (!isReplayCut || hoveredCandle.time <= replayCutTime) ? hoveredCandle : null;
  const activeCandle = validHoveredCandle ?? candles[candles.length - 1] ?? null;
  const fallbackPrevClose =
    candles.length > 1 ? candles[candles.length - 2].close : activeCandle?.open ?? 0;
  const basePrice = validHoveredCandle
    ? (hoveredPrevClose ?? activeCandle?.open ?? 0)
    : fallbackPrevClose;

  const labelMuted = theme === 'dark' ? 'text-[#787b86]' : 'text-slate-600';
  const titleText = theme === 'dark' ? 'text-[#e5e7eb]' : 'text-slate-900';
  const formatNum = (val: number) => val.toFixed(precision);

  const change = activeCandle ? activeCandle.close - basePrice : 0;
  const changePct = activeCandle && basePrice !== 0 ? (change / basePrice) * 100 : 0;
  const isPositive = change >= 0;
  const barIsBullish = activeCandle ? activeCandle.close >= activeCandle.open : true;

  const valueColorClass = barIsBullish ? 'text-emerald-400' : 'text-rose-400';
  const changeColorClass = isPositive ? 'text-emerald-400' : 'text-rose-400';

  return (
    <>
      <div className="pointer-events-none absolute top-2 left-2 sm:top-2.5 sm:left-3 z-10 flex max-w-[calc(100%-68px)] sm:max-w-[calc(100%-88px)] flex-col items-start gap-1">
        {!cleanChart && (
          <div
            data-testid="ohlc-hud"
            className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-0.5 sm:gap-y-1 rounded px-1.5 py-0.5 sm:px-2 sm:py-1 text-[11px] sm:text-xs backdrop-blur-[2px]"
            style={{
              backgroundColor:
                theme === 'dark' ? 'rgba(0, 0, 0, 0.7)' : 'rgba(255, 255, 255, 0.82)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className={`font-semibold tracking-tight ${titleText}`}>
                {meta?.displayName ?? instrumentId}
              </span>
              <span className={`text-[11px] font-medium ${labelMuted}`}>· {tfConfig.label}</span>
              <SourceBadge
                source={dataSource}
                streamStatus={oandaStreamStatus}
                marketClosed={marketClosed}
              />
              {replayActive && (
                <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-medium text-blue-300 border border-blue-500/40">
                  REPLAY
                </span>
              )}
              {candlesLoading && <Loader2 className="h-3 w-3 animate-spin text-sky-400" />}
            </div>

            {activeCandle && (
              <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-2.5 gap-y-0.5 font-mono-num text-[10px] sm:text-[11px]">
                <span>
                  <span className={labelMuted}>O </span>
                  <span className={valueColorClass}>{formatNum(activeCandle.open)}</span>
                </span>
                <span>
                  <span className={labelMuted}>H </span>
                  <span className={valueColorClass}>{formatNum(activeCandle.high)}</span>
                </span>
                <span>
                  <span className={labelMuted}>L </span>
                  <span className={valueColorClass}>{formatNum(activeCandle.low)}</span>
                </span>
                <span>
                  <span className={labelMuted}>C </span>
                  <span className={valueColorClass}>{formatNum(activeCandle.close)}</span>
                </span>
                <span className={changeColorClass}>
                  {change >= 0 ? '+' : ''}
                  {change.toFixed(precision)} ({changePct >= 0 ? '+' : ''}
                  {changePct.toFixed(2)}%)
                </span>
                <span className="hidden sm:inline">
                  <span className={labelMuted}>Tick Vol </span>
                  <span className={titleText}>{activeCandle.volume.toLocaleString()}</span>
                </span>
                {latestQuote && !isReplayCut && (
                  <span className="hidden sm:inline">
                    <span className={labelMuted}>Bid/Ask </span>
                    <span className={titleText}>
                      {formatNum(latestQuote.bid)} / {formatNum(latestQuote.ask)}
                    </span>
                    <span className={`ml-1.5 ${labelMuted}`}>
                      ({latestQuote.spread.toFixed(precision)})
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <IndicatorLegend />
      </div>

      {candlesError && (
        <div className="absolute top-12 left-3 z-20 flex items-center gap-2 rounded border border-rose-500/40 bg-rose-950/90 px-3 py-1.5 text-xs text-rose-200 shadow-lg">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{candlesError}</span>
          <button
            type="button"
            onClick={() => void loadHistoricalCandles(instrumentId, timeframe)}
            className="inline-flex items-center gap-1 rounded border border-rose-400/40 bg-rose-900/60 px-2 py-0.5 text-[11px] font-medium hover:bg-rose-800/70"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}
    </>
  );
}
