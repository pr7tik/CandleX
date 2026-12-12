import { useEffect, useState } from 'react';
import { Activity, Database, Radio } from 'lucide-react';
import { findInstrumentMeta, getTimeframeConfig } from '@candlex/shared';
import { formatClockForTimezone } from '../../chart/timezoneUtils';
import { useChartStore } from '../../stores/useChartStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { selectInstrumentMarketClosed, useMarketStore } from '../../stores/useMarketStore';
import { getVisibleCandlesForReplay, useReplayStore } from '../../stores/useReplayStore';

export function BottomStatusBar() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const timezone = useChartStore((s) => s.settings.timezone);
  const instruments = useMarketStore((s) => s.instruments);
  const candles = useMarketStore((s) => s.candles);
  const candlesCount = candles.length;
  const candlesLoading = useMarketStore((s) => s.candlesLoading);
  const replayActive = useReplayStore((s) => s.active);
  const replaySelecting = useReplayStore((s) => s.selecting);
  const replayCutTime = useReplayStore((s) => s.cutTime);
  const replayVisibleCount =
    replayActive && !replaySelecting && replayCutTime !== null
      ? getVisibleCandlesForReplay(candles, replayActive, replayCutTime, replaySelecting).length
      : candlesCount;
  const candlesCached = useMarketStore((s) => s.candlesCached);
  const dataSource = useMarketStore((s) => s.dataSource);
  const latestQuote = useMarketStore((s) => s.latestQuote);
  const watchlistQuotes = useMarketStore((s) => s.watchlistQuotes);
  const wsState = useMarketStore((s) => s.wsState);
  const oandaStreamStatus = useMarketStore((s) => s.oandaStreamStatus);
  const backendHealth = useMarketStore((s) => s.backendHealth);
  const backendChecked = useMarketStore((s) => s.backendChecked);
  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const enabledIndicatorsCount = activeIndicators.filter((i) => i.enabled).length;

  const [clockNow, setClockNow] = useState(() => formatClockForTimezone(new Date(), timezone));

  useEffect(() => {
    setClockNow(formatClockForTimezone(new Date(), timezone));
    const timer = window.setInterval(() => {
      setClockNow(formatClockForTimezone(new Date(), timezone));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timezone]);

  const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
  const tf = getTimeframeConfig(timeframe);
  const marketClosed = selectInstrumentMarketClosed(
    { instruments, dataSource, latestQuote, watchlistQuotes, candles },
    instrumentId,
    timeframe,
  );

  const isInitialFeedPending = !backendChecked && candlesCount === 0 && dataSource === 'mock';
  const dataBadge = isInitialFeedPending
    ? { label: 'CONNECTING FEED...', dot: 'bg-slate-400', text: 'text-[#9ca3af]' }
    : dataSource === 'oanda-live'
      ? { label: 'OANDA LIVE', dot: 'bg-emerald-400', text: 'text-emerald-400' }
      : dataSource === 'oanda-practice'
        ? { label: 'OANDA PRACTICE', dot: 'bg-sky-400', text: 'text-sky-300' }
        : { label: 'DEV MOCK — NO OANDA CREDS', dot: 'bg-amber-400', text: 'text-amber-400' };

  const streamLabel =
    wsState !== 'connected'
      ? `WS ${wsState}`
      : marketClosed
        ? 'Market Closed'
        : oandaStreamStatus === 'connected'
          ? 'Stream Live'
          : oandaStreamStatus === 'connecting' || oandaStreamStatus === 'reconnecting'
            ? `Stream ${oandaStreamStatus}`
            : oandaStreamStatus === 'unconfigured'
              ? 'WS Ready (No OANDA Key)'
              : 'Stream Idle';

  const streamTextColor =
    wsState !== 'connected'
      ? 'text-amber-400'
      : marketClosed
        ? 'text-rose-400'
        : oandaStreamStatus === 'connected'
          ? 'text-emerald-400'
          : oandaStreamStatus === 'reconnecting'
            ? 'text-amber-400'
            : 'text-[#787b86]';

  return (
    <footer className="hidden md:flex h-6 shrink-0 border-t border-white/25 bg-black px-3 items-center justify-between text-[11px] text-[#787b86]">
      <div className="flex items-center gap-3 min-w-0">
        <span className={`inline-flex items-center gap-1.5 font-medium ${dataBadge.text}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${dataBadge.dot}`} />
          {dataBadge.label}
        </span>

        <span className="hidden sm:inline text-[#2c2c32]">|</span>

        <span className={`hidden sm:inline-flex items-center gap-1 ${streamTextColor}`}>
          <Radio className="h-3 w-3" />
          {streamLabel}
        </span>

        <span className="hidden md:inline text-[#2c2c32]">|</span>

        <span className="hidden md:inline-flex items-center gap-1">
          <Activity className="h-3 w-3 text-[#555760]" />
          {backendChecked ? (
            backendHealth ? (
              <span className="text-emerald-400">
                API Online (P{backendHealth.phase} · {backendHealth.oandaEnv})
              </span>
            ) : (
              <span className="text-rose-400">API Offline</span>
            )
          ) : (
            <span>Checking API...</span>
          )}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0 font-mono-num">
        <span className="hidden md:inline text-[#787b86]">
          {meta ? `${meta.displayName} (${meta.category.toUpperCase()})` : instrumentId} ·{' '}
          {tf.granularity} ·{' '}
          {replayActive && replayCutTime !== null
            ? `${replayVisibleCount}/${candlesCount} bars (Replay)`
            : candlesLoading && candlesCount === 0
              ? 'Loading bars...'
              : `${candlesCount} bars`}
          {candlesCached ? ' (cached)' : ''}
        </span>
        <span className="hidden lg:inline-flex items-center gap-1 text-[#787b86]">
          <Database className="h-3 w-3 text-[#555760]" />
          {activeIndicators.length === 0
            ? 'Indicators: 0 (Clean Default)'
            : `Indicators: ${activeIndicators.length} (${enabledIndicatorsCount} active)`}
        </span>
        <span className="text-slate-300">{clockNow}</span>
      </div>
    </footer>
  );
}
