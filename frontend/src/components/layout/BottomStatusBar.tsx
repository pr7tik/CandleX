import { useEffect, useState } from 'react';
import { Activity, Database, Radio } from 'lucide-react';
import { findInstrumentMeta, getTimeframeConfig } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { useMarketStore } from '../../stores/useMarketStore';
import { getVisibleCandlesForReplay, useReplayStore } from '../../stores/useReplayStore';

function formatUtcClock(date: Date): string {
  return date.toISOString().slice(11, 19) + ' UTC';
}

export function BottomStatusBar() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const instruments = useMarketStore((s) => s.instruments);
  const candles = useMarketStore((s) => s.candles);
  const candlesCount = candles.length;
  const replayActive = useReplayStore((s) => s.active);
  const replayCutTime = useReplayStore((s) => s.cutTime);
  const replayVisibleCount =
    replayActive && replayCutTime !== null
      ? getVisibleCandlesForReplay(candles, replayActive, replayCutTime).length
      : candlesCount;
  const candlesCached = useMarketStore((s) => s.candlesCached);
  const dataSource = useMarketStore((s) => s.dataSource);
  const wsState = useMarketStore((s) => s.wsState);
  const oandaStreamStatus = useMarketStore((s) => s.oandaStreamStatus);
  const backendHealth = useMarketStore((s) => s.backendHealth);
  const backendChecked = useMarketStore((s) => s.backendChecked);
  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const enabledIndicatorsCount = activeIndicators.filter((i) => i.enabled).length;

  const [utcNow, setUtcNow] = useState(() => formatUtcClock(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcNow(formatUtcClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
  const tf = getTimeframeConfig(timeframe);

  const dataBadge =
    dataSource === 'oanda-live'
      ? { label: 'OANDA LIVE', dot: 'bg-emerald-400', text: 'text-emerald-400' }
      : dataSource === 'oanda-practice'
        ? { label: 'OANDA PRACTICE', dot: 'bg-sky-400', text: 'text-sky-300' }
        : { label: 'DEV MOCK — NO OANDA CREDS', dot: 'bg-amber-400', text: 'text-amber-400' };

  const streamLabel =
    wsState !== 'connected'
      ? `WS ${wsState}`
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
      : oandaStreamStatus === 'connected'
        ? 'text-emerald-400'
        : oandaStreamStatus === 'reconnecting'
          ? 'text-amber-400'
          : 'text-[#787b86]';

  return (
    <footer className="h-6 shrink-0 border-t border-white/25 bg-black px-3 flex items-center justify-between text-[11px] text-[#787b86]">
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
            : `${candlesCount} bars`}
          {candlesCached ? ' (cached)' : ''}
        </span>
        <span className="hidden lg:inline-flex items-center gap-1 text-[#787b86]">
          <Database className="h-3 w-3 text-[#555760]" />
          {activeIndicators.length === 0
            ? 'Indicators: 0 (Clean Default)'
            : `Indicators: ${activeIndicators.length} (${enabledIndicatorsCount} active)`}
        </span>
        <span className="text-slate-300">{utcNow}</span>
      </div>
    </footer>
  );
}
