import { useEffect, useRef, useState } from 'react';
import { Loader2, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import type { ChartDrawing, DrawingPoint, OhlcSnapshot } from '@charting/shared';
import { ChartController } from '../../engine/ChartController';
import { DrawingManager } from '../../engine/drawings/DrawingManager';
import { fetchHistoricalCandles } from '../../services/api.client';
import { marketWsClient } from '../../services/ws.client';
import { useChartStore } from '../../stores/chart.store';
import { drawingScopeKey, useDrawingStore } from '../../stores/drawing.store';
import { useSettingsStore } from '../../stores/settings.store';
import { DrawingStyleBar } from './DrawingStyleBar';
import { OhlcLegend } from './OhlcLegend';
import { TextAnnotationModal } from './TextAnnotationModal';

interface LiveQuote {
  bid: number;
  ask: number;
}

const EMPTY_DRAWINGS: ChartDrawing[] = [];

export function ChartCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ChartController | null>(null);
  const drawingManagerRef = useRef<DrawingManager | null>(null);

  const selectedInstrumentId = useChartStore((s) => s.selectedInstrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const chartType = useChartStore((s) => s.chartType);
  const dataSourceMode = useChartStore((s) => s.dataSourceMode);
  const crosshairMode = useChartStore((s) => s.crosshairMode);
  const isLoadingCandles = useChartStore((s) => s.isLoadingCandles);
  const candlesError = useChartStore((s) => s.candlesError);
  const instrument = useChartStore((s) => s.getSelectedInstrument());
  const settings = useSettingsStore((s) => s.settings);

  const scopeKey = drawingScopeKey(selectedInstrumentId, timeframe);
  const drawingsByScope = useDrawingStore((s) => s.drawingsByScope);
  const drawings = drawingsByScope[scopeKey] ?? EMPTY_DRAWINGS;
  const selectedDrawingId = useDrawingStore((s) => s.selectedDrawingId);
  const activeTool = useDrawingStore((s) => s.activeTool);

  const loadInstruments = useChartStore((s) => s.loadInstruments);
  const setCandleCount = useChartStore((s) => s.setCandleCount);
  const setDataSourceMode = useChartStore((s) => s.setDataSourceMode);
  const setCandleLoading = useChartStore((s) => s.setCandleLoading);

  const [ohlc, setOhlc] = useState<OhlcSnapshot | null>(null);
  const [liveQuote, setLiveQuote] = useState<LiveQuote | null>(null);

  const [pendingTextPoint, setPendingTextPoint] = useState<DrawingPoint | null>(null);
  const [editingTextDrawing, setEditingTextDrawing] = useState<ChartDrawing | null>(null);

  useEffect(() => {
    void loadInstruments();
    marketWsClient.connect();
  }, [loadInstruments]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const controller = new ChartController(el, useSettingsStore.getState().settings);
    controllerRef.current = controller;
    controller.subscribeOhlc((snapshot) => {
      setOhlc(snapshot);
    });

    const drawingManager = new DrawingManager(el, controller, (pt) => {
      setPendingTextPoint(pt);
    });
    drawingManagerRef.current = drawingManager;

    let rafId = 0;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        controller.resize(width, height);
      });
    });

    resizeObserver.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      drawingManager.destroy();
      drawingManagerRef.current = null;
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  // Load historical candles first, then attach live WS candle stream
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;

    controller.setTimeframe(timeframe);
    drawingManagerRef.current?.setScope(selectedInstrumentId, timeframe);
    useDrawingStore.getState().selectDrawing(null);

    const abortController = new AbortController();
    let subscribed = false;

    setCandleLoading(true, null);
    setLiveQuote(null);

    fetchHistoricalCandles(selectedInstrumentId, timeframe, 500, abortController.signal)
      .then((res) => {
        if (abortController.signal.aborted) return;
        controller.setCandles(res.candles, instrument);
        setCandleCount(res.candles.length);
        setDataSourceMode(res.mode);
        setCandleLoading(false, null);

        marketWsClient.subscribeCandle(selectedInstrumentId, timeframe);
        subscribed = true;
      })
      .catch((err: unknown) => {
        if (abortController.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : 'Failed to load market candles';
        setCandleLoading(false, message);
      });

    return () => {
      abortController.abort();
      if (subscribed) {
        marketWsClient.unsubscribeCandle(selectedInstrumentId, timeframe);
      }
    };
  }, [
    selectedInstrumentId,
    timeframe,
    instrument,
    setCandleCount,
    setDataSourceMode,
    setCandleLoading,
  ]);

  useEffect(() => {
    const unsubscribe = marketWsClient.subscribe((msg) => {
      if (msg.type === 'status') {
        setDataSourceMode(msg.mode);
        return;
      }

      if (msg.type === 'tick' && msg.tick.instrument === selectedInstrumentId) {
        setLiveQuote({ bid: msg.tick.bid, ask: msg.tick.ask });
        return;
      }

      if (
        (msg.type === 'candle_update' || msg.type === 'candle_reconciled') &&
        msg.instrument === selectedInstrumentId &&
        msg.timeframe === timeframe
      ) {
        controllerRef.current?.upsertCandle(msg.candle, msg.provisional);
      }
    });

    return unsubscribe;
  }, [selectedInstrumentId, timeframe, setDataSourceMode]);

  useEffect(() => {
    controllerRef.current?.setDrawings(drawings, selectedDrawingId);
  }, [drawings, selectedDrawingId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const store = useDrawingStore.getState();

      if (e.key === 'Escape') {
        drawingManagerRef.current?.cancelDraft();
        store.setActiveTool('cursor');
        store.selectDrawing(null);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && store.selectedDrawingId) {
        e.preventDefault();
        store.deleteDrawing(selectedInstrumentId, timeframe, store.selectedDrawingId);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          store.redo(selectedInstrumentId, timeframe);
        } else {
          store.undo(selectedInstrumentId, timeframe);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo(selectedInstrumentId, timeframe);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedInstrumentId, timeframe]);

  useEffect(() => {
    controllerRef.current?.setCrosshairMode(crosshairMode);
  }, [crosshairMode]);

  useEffect(() => {
    controllerRef.current?.setChartType(chartType);
  }, [chartType]);

  useEffect(() => {
    controllerRef.current?.applySettings(settings);
  }, [settings]);

  const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId) ?? null;
  const isDrawingMode = activeTool !== 'crosshair' && activeTool !== 'cursor';

  return (
    <div
      className="relative flex-1 overflow-hidden"
      style={{
        backgroundColor: settings.bgColor,
        cursor: isDrawingMode ? 'crosshair' : 'default',
      }}
    >
      <OhlcLegend
        instrument={instrument}
        timeframe={timeframe}
        mode={dataSourceMode}
        hasError={Boolean(candlesError)}
        ohlc={ohlc}
        bid={liveQuote?.bid}
        ask={liveQuote?.ask}
      />

      {selectedDrawing && (
        <DrawingStyleBar
          drawing={selectedDrawing}
          instrument={selectedInstrumentId}
          timeframe={timeframe}
          onEditText={(d) => setEditingTextDrawing(d)}
        />
      )}

      {isLoadingCandles && (
        <div className="pointer-events-none absolute top-3 right-20 z-20 flex items-center gap-1.5 rounded border border-[#2a2e39] bg-[#1e222d]/90 px-2.5 py-1 text-xs text-[#b2b5be]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2962ff]" />
          <span>Loading history...</span>
        </div>
      )}

      {candlesError && (
        <div className="absolute top-14 left-3 z-20 max-w-md rounded border border-[#ef5350]/40 bg-[#1e222d]/95 px-3 py-2 text-xs text-[#ef5350] shadow-lg">
          {candlesError}
        </div>
      )}

      <div ref={containerRef} className="h-full w-full" />

      <div className="absolute right-16 bottom-9 z-10 flex items-center gap-1 rounded border border-[#2a2e39] bg-[#1e222d]/90 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => controllerRef.current?.zoomIn()}
          title="Zoom In"
          className="flex h-6 w-6 items-center justify-center rounded text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => controllerRef.current?.zoomOut()}
          title="Zoom Out"
          className="flex h-6 w-6 items-center justify-center rounded text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-[#2a2e39]" />
        <button
          type="button"
          onClick={() => controllerRef.current?.resetAutoPriceScale()}
          title="Auto-Fit Price Scale"
          className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Auto</span>
        </button>
        <button
          type="button"
          onClick={() => controllerRef.current?.fitContent()}
          title="Fit All Loaded Candles"
          className="flex h-6 w-6 items-center justify-center rounded text-[#b2b5be] hover:bg-[#2a2e39] hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <TextAnnotationModal
        open={pendingTextPoint !== null || editingTextDrawing !== null}
        initialText={editingTextDrawing?.style.text ?? ''}
        onCancel={() => {
          setPendingTextPoint(null);
          setEditingTextDrawing(null);
        }}
        onConfirm={(text) => {
          const store = useDrawingStore.getState();
          if (editingTextDrawing) {
            store.updateDrawingStyle(
              selectedInstrumentId,
              timeframe,
              editingTextDrawing.id,
              { text },
            );
            setEditingTextDrawing(null);
            return;
          }
          if (pendingTextPoint) {
            const now = Date.now();
            store.addDrawing({
              id: crypto.randomUUID(),
              instrument: selectedInstrumentId,
              timeframe,
              toolType: 'text',
              points: [pendingTextPoint],
              style: {
                color: store.defaultColor,
                lineWidth: store.defaultLineWidth,
                text,
              },
              visible: true,
              locked: false,
              createdAt: now,
              updatedAt: now,
            });
            store.setActiveTool('cursor');
            setPendingTextPoint(null);
          }
        }}
      />
    </div>
  );
}