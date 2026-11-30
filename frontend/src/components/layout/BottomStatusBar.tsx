import { useEffect, useState } from 'react';
import { Database, Radio } from 'lucide-react';
import { marketWsClient, type WsConnectionState } from '../../services/ws.client';
import { useChartStore } from '../../stores/chart.store';

function formatUtcClock(date: Date): string {
  return date.toISOString().slice(11, 19) + ' UTC';
}

export function BottomStatusBar() {
  const candleCount = useChartStore((s) => s.candleCount);
  const dataSourceMode = useChartStore((s) => s.dataSourceMode);
  const candlesError = useChartStore((s) => s.candlesError);
  const activeIndicatorCount = useChartStore((s) => s.activeIndicatorIds.length);
  const instrument = useChartStore((s) => s.getSelectedInstrument());
  const timeframe = useChartStore((s) => s.timeframe);

  const [utcTime, setUtcTime] = useState(() => formatUtcClock(new Date()));
  const [wsState, setWsState] = useState<WsConnectionState>('connecting');
  const [oandaStreamConnected, setOandaStreamConnected] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcTime(formatUtcClock(new Date()));
    }, 1000);

    const unsubState = marketWsClient.subscribeState(setWsState);
    const unsubMsg = marketWsClient.subscribe((msg) => {
      if (msg.type === 'status') {
        setOandaStreamConnected(msg.oandaStreamConnected);
      }
    });

    return () => {
      window.clearInterval(timer);
      unsubState();
      unsubMsg();
    };
  }, []);

  const modeLabel =
    dataSourceMode === 'oanda-live'
      ? 'OANDA Live'
      : dataSourceMode === 'oanda-practice'
        ? 'OANDA Practice'
        : dataSourceMode === 'mock-dev'
          ? 'Mock Dev Mode (Configure .env for OANDA)'
          : candlesError
            ? 'Backend Unavailable'
            : 'Connecting to Market API...';

  const modeColor =
    dataSourceMode === 'oanda-live'
      ? 'text-emerald-400'
      : dataSourceMode === 'oanda-practice'
        ? 'text-sky-400'
        : dataSourceMode === 'mock-dev'
          ? 'text-amber-300'
          : candlesError
            ? 'text-rose-400'
            : 'text-[#b2b5be]';

  const wsLabel =
    wsState === 'connected'
      ? 'WS: Connected'
      : wsState === 'reconnecting'
        ? 'WS: Reconnecting...'
        : 'WS: Connecting...';

  const wsColor =
    wsState === 'connected' ? 'text-emerald-400' : 'text-amber-300';

  return (
    <footer className="flex h-7 shrink-0 items-center justify-between border-t border-[#2a2e39] bg-[#1e222d] px-3 text-[11px] text-[#787b86] select-none">
      <div className="flex items-center gap-3">
        <div className={`flex items-center gap-1.5 ${modeColor}`}>
          <Database className="h-3 w-3" />
          <span className="font-medium">{modeLabel}</span>
        </div>

        <span className="hidden h-3.5 w-px bg-[#2a2e39] sm:inline-block" />

        <div className={`hidden items-center gap-1.5 sm:flex ${wsColor}`}>
          <Radio className="h-3 w-3" />
          <span>{wsLabel}</span>
          {wsState === 'connected' && (
            <span className="text-[#787b86]">
              ({oandaStreamConnected ? 'Stream Active' : 'Stream Idle'})
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 tabular-nums">
        <span className="hidden md:inline">
          {instrument.id} · {timeframe} · {candleCount} candles
        </span>
        <span className="hidden h-3.5 w-px bg-[#2a2e39] md:inline-block" />
        <span className="hidden lg:inline">
          Indicators: {activeIndicatorCount} (Clean Default)
        </span>
        <span className="hidden h-3.5 w-px bg-[#2a2e39] lg:inline-block" />
        <span className="text-[#b2b5be]">{utcTime}</span>
      </div>
    </footer>
  );
}