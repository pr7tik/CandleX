import { useEffect, useMemo } from 'react';
import type { AuthUser, Timeframe } from '@candlex/shared';
import { TerminalShell } from './components/layout/TerminalShell';
import { API_BASE_URL } from './config/runtimeConfig';
import { wsClient } from './services/wsClient';
import { useChartStore } from './stores/useChartStore';
import { useLayoutStore } from './stores/useLayoutStore';
import { useMarketStore } from './stores/useMarketStore';
import { useReplayStore } from './stores/useReplayStore';
import { useWatchlistStore } from './stores/useWatchlistStore';

export function App() {
  const sessionChecked = useLayoutStore((s) => s.sessionChecked);
  const showHome = useLayoutStore((s) => s.showHome);

  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const setInstrument = useChartStore((s) => s.setInstrument);

  const watchlistIds = useWatchlistStore((s) => s.watchlistIds);
  const redlistIds = useWatchlistStore((s) => s.redlistIds);

  const instruments = useMarketStore((s) => s.instruments);
  const instrumentsLoading = useMarketStore((s) => s.instrumentsLoading);
  const activeSeriesKey = useMarketStore((s) => s.activeSeriesKey);
  const candlesLoading = useMarketStore((s) => s.candlesLoading);
  const candlesError = useMarketStore((s) => s.candlesError);

  const loadInstruments = useMarketStore((s) => s.loadInstruments);
  const loadHistoricalCandles = useMarketStore((s) => s.loadHistoricalCandles);
  const loadWatchlistQuotes = useMarketStore((s) => s.loadWatchlistQuotes);
  const checkBackendHealth = useMarketStore((s) => s.checkBackendHealth);
  const applyLiveTick = useMarketStore((s) => s.applyLiveTick);
  const applyLiveCandle = useMarketStore((s) => s.applyLiveCandle);
  const applyReconciledCandles = useMarketStore((s) => s.applyReconciledCandles);
  const setWsState = useMarketStore((s) => s.setWsState);
  const setOandaStreamStatus = useMarketStore((s) => s.setOandaStreamStatus);

  const allTrackedListIds = useMemo(
    () => Array.from(new Set([...watchlistIds, ...redlistIds])),
    [watchlistIds, redlistIds],
  );

  // Hydrate optional session & listen for homepage handoff (guest or signed-in)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('terminal') === '1') {
      const targetInstrument = params.get('instrument') || 'XAU_USD';
      const targetTimeframe = (params.get('timeframe') as Timeframe | null) || '1D';
      useChartStore.getState().setInstrument(targetInstrument);
      useChartStore.getState().setTimeframe(targetTimeframe);
      useLayoutStore.getState().setShowHome(false);
    }

    void useLayoutStore.getState().hydrateSession();

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        token?: string | null;
        user?: AuthUser | null;
        instrument?: string;
        timeframe?: Timeframe;
      } | null;
      if (data?.type === 'CANDLEX_ENTER_TERMINAL') {
        const targetInstrument = data.instrument || 'XAU_USD';
        const targetTimeframe = data.timeframe || '1D';
        useChartStore.getState().setInstrument(targetInstrument);
        useChartStore.getState().setTimeframe(targetTimeframe);

        if (data.token && data.user) {
          void useLayoutStore.getState().hydrateFromHomeMessage(data.token, data.user);
        } else {
          useLayoutStore.getState().setShowHome(false);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Connect market streams & load instruments (accessible with or without sign-in)
  useEffect(() => {
    void checkBackendHealth();
    void loadInstruments();

    const unsubState = wsClient.onStateChange((state) => {
      setWsState(state);
    });

    const unsubMessages = wsClient.onMessage((msg) => {
      const currentInstrument = useChartStore.getState().instrumentId;
      const currentTimeframe = useChartStore.getState().timeframe;

      switch (msg.type) {
        case 'stream_status':
          setOandaStreamStatus(msg.status, msg.message ?? null);
          break;
        case 'tick':
          applyLiveTick(currentInstrument, msg.quote);
          break;
        case 'candle_update':
          applyLiveCandle(currentInstrument, currentTimeframe, msg.candle);
          break;
        case 'candle_reconcile':
          applyReconciledCandles(currentInstrument, currentTimeframe, msg.candles);
          break;
      }
    });

    wsClient.retain();

    return () => {
      unsubState();
      unsubMessages();
      wsClient.release();
    };
  }, [
    checkBackendHealth,
    loadInstruments,
    setWsState,
    setOandaStreamStatus,
    applyLiveTick,
    applyLiveCandle,
    applyReconciledCandles,
  ]);

  useEffect(() => {
    if (instrumentsLoading || instruments.length === 0) return;
    if (!instruments.some((inst) => inst.id === instrumentId)) {
      setInstrument(instruments[0].id);
    }
  }, [instruments, instrumentsLoading, instrumentId, setInstrument]);

  useEffect(() => {
    if (useReplayStore.getState().active) {
      useReplayStore.getState().exitReplay();
    }
  }, [instrumentId]);

  useEffect(() => {
    wsClient.unsubscribeChart();
    void loadHistoricalCandles(instrumentId, timeframe);
  }, [instrumentId, timeframe, loadHistoricalCandles]);

  useEffect(() => {
    const expectedKey = `${instrumentId}:${timeframe}`;
    if (activeSeriesKey === expectedKey && !candlesLoading && !candlesError) {
      wsClient.subscribeChart(instrumentId, timeframe);
    }
  }, [instrumentId, timeframe, activeSeriesKey, candlesLoading, candlesError]);

  useEffect(() => {
    void loadWatchlistQuotes(allTrackedListIds);
    wsClient.subscribeQuotes(allTrackedListIds);
  }, [allTrackedListIds, loadWatchlistQuotes]);

  if (!sessionChecked) {
    return (
      <div className="h-screen w-screen bg-black flex items-center justify-center">
        <div className="h-7 w-7 rounded-full border-2 border-[#2962ff] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (showHome) {
    const homeSrc = API_BASE_URL
      ? `/home/index.html?apiBase=${encodeURIComponent(API_BASE_URL)}`
      : '/home/index.html';
    return (
      <iframe
        src={homeSrc}
        title="CandleX Home"
        className="h-screen w-screen border-0 block bg-black"
      />
    );
  }

  return <TerminalShell />;
}

export default App;
