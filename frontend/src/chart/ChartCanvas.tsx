import { useEffect, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  PriceScaleMode,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  findInstrumentMeta,
  type Candle,
  type CrosshairModeSetting,
  type PriceScaleModeSetting,
  type Timeframe,
} from '@candlex/shared';
import { DrawingObjectsPopover } from '../components/chart/DrawingObjectsPopover';
import { DrawingToolbarFloating } from '../components/chart/DrawingToolbarFloating';
import { QuickToolsBar } from '../components/chart/QuickToolsBar';
import { ReplayBarFloating } from '../components/chart/ReplayBarFloating';
import { TextAnnotationEditor } from '../components/chart/TextAnnotationEditor';
import { wsClient } from '../services/wsClient';
import { indicatorExecutionService } from '../indicators/indicatorService';
import { useChartStore } from '../stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../stores/useDrawingStore';
import { useIndicatorStore } from '../stores/useIndicatorStore';
import { reconcileCandlesInSeries, useMarketStore } from '../stores/useMarketStore';
import {
  getReplayIntervalMs,
  getVisibleCandlesForReplay,
  useReplayStore,
} from '../stores/useReplayStore';
import { DrawingManager } from './DrawingManager';
import { IndicatorRenderer } from './IndicatorRenderer';
import { computeZoomedLogicalRange, computeZoomedPriceRange } from './priceScaleZoom';
import {
  resolveMagnetSnapPoint,
  screenXToTime,
  timeToScreenX,
} from './primitives/coordinateUtils';
import {
  applySeriesAppearance,
  createMainSeries,
  setSeriesDataset,
  updateSeriesSingleCandle,
  type HeikinAshiTracker,
  type MainSeriesApi,
} from './seriesAdapter';

function getDisplayCandlesFromStores(): Candle[] {
  const full = useMarketStore.getState().candles;
  const replay = useReplayStore.getState();
  return getVisibleCandlesForReplay(full, replay.active, replay.cutTime, replay.selecting);
}

function findNearestCandleByTime(candles: readonly Candle[], timeSec: number): Candle | null {
  if (candles.length === 0) return null;
  let lo = 0;
  let hi = candles.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time < timeSec) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  const candidate = candles[lo];
  if (lo > 0) {
    const prev = candles[lo - 1];
    if (Math.abs(prev.time - timeSec) < Math.abs(candidate.time - timeSec)) {
      return prev;
    }
  }
  return candidate;
}

function formatReplayCutDate(timeSec: number, timeframe: Timeframe): string {
  const date = new Date(timeSec * 1000);
  const showTime = timeframe === '1m' || timeframe === '5m' || timeframe === '15m' || timeframe === '30m' || timeframe === '1h' || timeframe === '4h';
  const parts = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    ...(showTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
    timeZone: 'UTC',
  }).formatToParts(date);

  const lookup = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const base = `${lookup('weekday')} ${lookup('day')} ${lookup('month')} '${lookup('year')}`;
  if (!showTime) return base;
  return `${base} ${lookup('hour')}:${lookup('minute')} ${lookup('dayPeriod')}`;
}

function mapCrosshairMode(mode: CrosshairModeSetting): CrosshairMode {
  switch (mode) {
    case 'magnet':
      return CrosshairMode.Magnet;
    case 'hidden':
      return CrosshairMode.Hidden;
    default:
      return CrosshairMode.Normal;
  }
}

function mapPriceScaleMode(mode: PriceScaleModeSetting): PriceScaleMode {
  switch (mode) {
    case 'logarithmic':
      return PriceScaleMode.Logarithmic;
    case 'percentage':
      return PriceScaleMode.Percentage;
    default:
      return PriceScaleMode.Normal;
  }
}

export function ChartCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<MainSeriesApi | null>(null);
  const seriesChartTypeRef = useRef(useChartStore.getState().chartType);
  const haTrackerRef = useRef<HeikinAshiTracker | null>(null);
  const drawingManagerRef = useRef<DrawingManager | null>(null);
  const indicatorRendererRef = useRef<IndicatorRenderer | null>(null);
  const indicatorLiveThrottleRef = useRef<number | null>(null);

  const readySeriesKeyRef = useRef<string | null>(null);
  const lastBarTimeRef = useRef<number>(0);
  const didInitialAutoFitRef = useRef<boolean>(false);
  const renderedReplayStateRef = useRef<{
    active: boolean;
    selecting: boolean;
    cutTime: number | null;
    lastRenderedTime: number;
  }>({
    active: false,
    selecting: false,
    cutTime: null,
    lastRenderedTime: 0,
  });

  const [draftHint, setDraftHint] = useState<string | null>(null);
  const [indicatorTickNonce, setIndicatorTickNonce] = useState(0);
  const [replayHover, setReplayHover] = useState<{
    x: number;
    y: number;
    plotWidth: number;
    plotHeight: number;
    timeSec: number;
    label: string;
  } | null>(null);
  const [magnetSnapDot, setMagnetSnapDot] = useState<{
    x: number;
    y: number;
    kind: string;
  } | null>(null);
  const applyingMagnetCrosshairRef = useRef(false);

  const instrumentId = useChartStore((s) => s.instrumentId);
  const timeframe = useChartStore((s) => s.timeframe);
  const chartType = useChartStore((s) => s.chartType);
  const settings = useChartStore((s) => s.settings);
  const fitContentNonce = useChartStore((s) => s.fitContentNonce);
  const resetPriceScaleNonce = useChartStore((s) => s.resetPriceScaleNonce);
  const toggleAutoScale = useChartStore((s) => s.toggleAutoScale);
  const setPriceScaleMode = useChartStore((s) => s.setPriceScaleMode);
  const resetChartView = useChartStore((s) => s.resetChartView);

  const replayActive = useReplayStore((s) => s.active);
  const replaySelecting = useReplayStore((s) => s.selecting);
  const replayCutTime = useReplayStore((s) => s.cutTime);
  const replayPlaying = useReplayStore((s) => s.isPlaying);
  const replaySpeed = useReplayStore((s) => s.speed);

  const historyLoadNonce = useMarketStore((s) => s.historyLoadNonce);
  const activeSeriesKey = useMarketStore((s) => s.activeSeriesKey);
  const instruments = useMarketStore((s) => s.instruments);
  const setHoveredTime = useMarketStore((s) => s.setHoveredTime);

  const chartKey = getDrawingChartKey(instrumentId, timeframe);
  const activeTool = useDrawingStore((s) => s.activeTool);
  const magnetEnabled = useDrawingStore((s) => s.magnetEnabled);
  const drawingsForChart = useDrawingStore((s) => s.drawingsByChartKey[chartKey]);
  const selectedDrawingId = useDrawingStore((s) => s.selectedDrawingId);
  const hideAllDrawings = useDrawingStore((s) => s.hideAllDrawings);

  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const customDefinitions = useIndicatorStore((s) => s.customDefinitions);

  useEffect(() => {
    if (!magnetEnabled || activeTool === 'cursor') {
      setMagnetSnapDot(null);
    }
  }, [magnetEnabled, activeTool]);

  // Create chart instance once with a single clean CandlestickSeries (no default indicators)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const state = useChartStore.getState();
    const initialSettings = state.settings;
    const initialInstrument = state.instrumentId;
    const initialMeta = findInstrumentMeta(initialInstrument);
    const initialPrecision = initialMeta?.displayPrecision ?? 5;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: initialSettings.backgroundColor },
        textColor: initialSettings.textColor,
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: 11,
        attributionLogo: false,
        panes: {
          separatorColor: '#1e293b',
          separatorHoverColor: '#38bdf8',
          enableResize: true,
        },
      },
      grid: {
        vertLines: {
          color: initialSettings.gridColor,
          visible: initialSettings.showGrid && !initialSettings.cleanChart,
        },
        horzLines: {
          color: initialSettings.gridColor,
          visible: initialSettings.showGrid && !initialSettings.cleanChart,
        },
      },
      crosshair: {
        mode: mapCrosshairMode(initialSettings.crosshairMode),
        vertLine: {
          color: initialSettings.crosshairColor,
          width: 1,
          style: LineStyle.Solid,
          labelBackgroundColor: '#1e293b',
        },
        horzLine: {
          color: initialSettings.crosshairColor,
          width: 1,
          style: LineStyle.Solid,
          labelBackgroundColor: '#1e293b',
        },
      },
      rightPriceScale: {
        visible: true,
        borderColor: initialSettings.gridColor,
        autoScale: initialSettings.autoScale,
        mode: mapPriceScaleMode(initialSettings.priceScaleMode),
        scaleMargins: {
          top: 0.08,
          bottom: 0.1,
        },
      },
      timeScale: {
        borderColor: initialSettings.gridColor,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 8,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        mouseWheel: true,
        pinch: true,
        axisPressedMouseMove: {
          time: true,
          price: true,
        },
      },
    });

    const initialSeries = createMainSeries(
      chart,
      state.chartType,
      initialSettings,
      initialPrecision,
    );

    const drawingManager = new DrawingManager(container, chart, initialSeries, {
      getInstrument: () => useChartStore.getState().instrumentId,
      getTimeframe: () => useChartStore.getState().timeframe,
      getChartType: () => seriesChartTypeRef.current,
      getCandles: () => getDisplayCandlesFromStores(),
      onDraftHintChange: (hint) => setDraftHint(hint),
    });

    chartRef.current = chart;
    seriesRef.current = initialSeries;
    seriesChartTypeRef.current = state.chartType;
    drawingManagerRef.current = drawingManager;
    indicatorRendererRef.current = new IndicatorRenderer(chart);

    const handleCrosshairMove = (param: {
      time?: unknown;
      point?: { x: number; y: number };
    }) => {
      if (applyingMagnetCrosshairRef.current) return;

      const dStore = useDrawingStore.getState();
      const replayState = useReplayStore.getState();
      const activeSeries = seriesRef.current;

      if (
        dStore.magnetEnabled &&
        param.point &&
        activeSeries &&
        dStore.activeTool !== 'cursor' &&
        !(replayState.active && replayState.selecting)
      ) {
        const currentTf = useChartStore.getState().timeframe;
        const singleValueOnly =
          seriesChartTypeRef.current === 'line' || seriesChartTypeRef.current === 'area';
        const snapped = resolveMagnetSnapPoint(
          param.point,
          chart,
          activeSeries,
          getDisplayCandlesFromStores(),
          currentTf,
          dStore.magnetIntensity,
          singleValueOnly,
        );

        if (snapped) {
          applyingMagnetCrosshairRef.current = true;
          try {
            chart.setCrosshairPosition(
              snapped.anchor.price,
              snapped.anchor.time as UTCTimestamp,
              activeSeries,
            );
          } finally {
            applyingMagnetCrosshairRef.current = false;
          }
          setHoveredTime(snapped.anchor.time);
          setMagnetSnapDot({
            x: snapped.screen.x,
            y: snapped.screen.y,
            kind: snapped.ohlcKind.toUpperCase(),
          });
          return;
        }
      }

      setMagnetSnapDot(null);
      if (param.time === undefined || param.time === null) {
        setHoveredTime(null);
        return;
      }
      if (typeof param.time === 'number') {
        setHoveredTime(param.time);
      }
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);

    const handlePriceScaleWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;

      const rect = container.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      const panes = chart.panes();
      let targetPaneIndex = 0;
      let yCursor = 0;
      let matchedPane = false;
      for (let i = 0; i < panes.length; i++) {
        const h = panes[i].getHeight();
        if (relY >= yCursor && relY < yCursor + h) {
          targetPaneIndex = i;
          matchedPane = true;
          break;
        }
        yCursor += h;
      }
      if (!matchedPane) return;

      const targetPriceScale =
        targetPaneIndex === 0
          ? chart.priceScale('right')
          : panes[targetPaneIndex].priceScale('right');
      const priceScaleWidth = targetPriceScale.width();
      const isOverRightPriceScale =
        priceScaleWidth > 0 && relX >= rect.width - priceScaleWidth;

      if (!isOverRightPriceScale) {
        // Horizontal time-scale wheel zoom over the chart plot area (50% intensity)
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

        const timeScale = chart.timeScale();
        const plotWidth = timeScale.width();
        const logicalRange = timeScale.getVisibleLogicalRange();
        if (!logicalRange || plotWidth <= 0) return;

        const nextLogical = computeZoomedLogicalRange(
          logicalRange,
          relX,
          plotWidth,
          e.deltaY,
          e.deltaMode,
        );
        if (!nextLogical) return;

        e.preventDefault();
        e.stopPropagation();
        timeScale.setVisibleLogicalRange(nextLogical);
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const currentMode = useChartStore.getState().settings.priceScaleMode;
      if (currentMode === 'percentage') return;

      const currentRange = targetPriceScale.getVisibleRange();
      if (!currentRange) return;

      const nextRange = computeZoomedPriceRange(
        currentRange,
        e.deltaY,
        e.deltaMode,
        currentMode === 'logarithmic',
      );
      if (!nextRange) return;

      targetPriceScale.setVisibleRange(nextRange);

      if (targetPaneIndex === 0 && useChartStore.getState().settings.autoScale) {
        useChartStore.getState().updateSettings({ autoScale: false });
      }
    };

    container.addEventListener('wheel', handlePriceScaleWheel, {
      passive: false,
      capture: true,
    });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.resize(Math.floor(width), Math.floor(height));
          if (didInitialAutoFitRef.current === false && lastBarTimeRef.current > 0) {
            didInitialAutoFitRef.current = true;
            chart.priceScale('right').applyOptions({ autoScale: true });
            chart.timeScale().fitContent();
            window.requestAnimationFrame(() => {
              chartRef.current?.priceScale('right').applyOptions({
                autoScale: useChartStore.getState().settings.autoScale,
              });
            });
          }
          drawingManager.syncFromStore();
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      container.removeEventListener('wheel', handlePriceScaleWheel, {
        capture: true,
      });
      resizeObserver.disconnect();
      if (indicatorLiveThrottleRef.current !== null) {
        window.clearTimeout(indicatorLiveThrottleRef.current);
        indicatorLiveThrottleRef.current = null;
      }
      indicatorRendererRef.current?.dispose();
      indicatorRendererRef.current = null;
      drawingManager.dispose();
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      drawingManagerRef.current = null;
      haTrackerRef.current = null;
      readySeriesKeyRef.current = null;
      didInitialAutoFitRef.current = false;
    };
  }, [setHoveredTime]);

  // Swap only the series (without recreating chart) if user changes ChartType
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || seriesChartTypeRef.current === chartType) return;

    const logicalRange = chart.timeScale().getVisibleLogicalRange();
    const oldSeries = seriesRef.current;

    const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
    const precision = meta?.displayPrecision ?? 5;
    const currentSettings = useChartStore.getState().settings;
    // Add new series on Pane 0 before removing oldSeries so secondary indicator panes never shift
    const nextSeries = createMainSeries(chart, chartType, currentSettings, precision);
    if (oldSeries) {
      chart.removeSeries(oldSeries);
    }

    seriesRef.current = nextSeries;
    seriesChartTypeRef.current = chartType;

    const candles = getDisplayCandlesFromStores();
    haTrackerRef.current = setSeriesDataset(nextSeries, chartType, candles);
    drawingManagerRef.current?.setSeries(nextSeries);
    drawingManagerRef.current?.syncFromStore();

    if (logicalRange) {
      chart.timeScale().setVisibleLogicalRange(logicalRange);
    }
  }, [chartType, instrumentId, instruments]);

  // Apply appearance & scale settings dynamically without recreating the chart
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    const labelBg = settings.theme === 'dark' ? '#1e293b' : '#334155';
    const effectiveCrosshairMode =
      activeTool === 'cursor'
        ? CrosshairMode.Hidden
        : mapCrosshairMode(settings.crosshairMode === 'hidden' ? 'normal' : settings.crosshairMode);

    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: settings.backgroundColor },
        textColor: settings.textColor,
        attributionLogo: false,
        panes: {
          separatorColor: settings.gridColor,
          separatorHoverColor: '#38bdf8',
          enableResize: true,
        },
      },
      grid: {
        vertLines: {
          color: settings.gridColor,
          visible: settings.showGrid && !settings.cleanChart,
        },
        horzLines: {
          color: settings.gridColor,
          visible: settings.showGrid && !settings.cleanChart,
        },
      },
      crosshair: {
        mode: effectiveCrosshairMode,
        vertLine: {
          color: settings.crosshairColor,
          width: 1,
          style: LineStyle.Solid,
          labelBackgroundColor: labelBg,
        },
        horzLine: {
          color: settings.crosshairColor,
          width: 1,
          style: LineStyle.Solid,
          labelBackgroundColor: labelBg,
        },
      },
      rightPriceScale: {
        borderColor: settings.gridColor,
        autoScale: settings.autoScale,
        mode: mapPriceScaleMode(settings.priceScaleMode),
      },
      timeScale: {
        borderColor: settings.gridColor,
        secondsVisible: timeframe === '1m',
      },
    });

    applySeriesAppearance(series, seriesChartTypeRef.current, settings);
  }, [settings, timeframe, activeTool]);

  // Load historical data via setData ONLY when fresh history finishes loading
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || historyLoadNonce === 0) return;

    const state = useMarketStore.getState();
    const expectedKey = `${instrumentId}:${timeframe}`;
    if (state.activeSeriesKey !== expectedKey) return;

    const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
    const precision = meta?.displayPrecision ?? 5;
    const isFirstChartFit = !didInitialAutoFitRef.current;

    applySeriesAppearance(series, seriesChartTypeRef.current, useChartStore.getState().settings, precision);
    const replay = useReplayStore.getState();
    const visibleCandles = getVisibleCandlesForReplay(
      state.candles,
      replay.active,
      replay.cutTime,
      replay.selecting,
    );
    haTrackerRef.current = setSeriesDataset(series, seriesChartTypeRef.current, visibleCandles);

    lastBarTimeRef.current =
      visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1].time : 0;
    renderedReplayStateRef.current = {
      active: replay.active,
      selecting: replay.selecting,
      cutTime: replay.cutTime,
      lastRenderedTime: lastBarTimeRef.current,
    };
    readySeriesKeyRef.current = expectedKey;

    if (visibleCandles.length > 0) {
      chart.priceScale('right').applyOptions({ autoScale: true });
      chart.timeScale().fitContent();
      if (isFirstChartFit) {
        didInitialAutoFitRef.current = true;
      }
      window.requestAnimationFrame(() => {
        if (isFirstChartFit) {
          chartRef.current?.timeScale().fitContent();
        }
        chartRef.current?.priceScale('right').applyOptions({
          autoScale: useChartStore.getState().settings.autoScale,
        });
        drawingManagerRef.current?.syncFromStore();
      });
    }
    drawingManagerRef.current?.syncFromStore();
  }, [historyLoadNonce, activeSeriesKey, instrumentId, timeframe, instruments]);

  // Sync drawing primitives when chart drawings, selection, visibility, or active tool change
  useEffect(() => {
    drawingManagerRef.current?.syncFromStore();
  }, [chartKey, drawingsForChart, selectedDrawingId, hideAllDrawings, activeTool]);

  // Cancel any in-progress draft if user switches instrument, timeframe, or active tool
  useEffect(() => {
    drawingManagerRef.current?.cancelDraft();
    drawingManagerRef.current?.clearMeasurement();
    useDrawingStore.getState().selectDrawing(null);
  }, [instrumentId, timeframe]);

  useEffect(() => {
    if (activeTool === 'cursor' || activeTool === 'crosshair') {
      drawingManagerRef.current?.cancelDraft();
    }
  }, [activeTool]);

  // Synchronize chart series when Bar Replay cuts, steps forward, re-selects, or exits
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    const expectedKey = `${instrumentId}:${timeframe}`;
    if (readySeriesKeyRef.current !== expectedKey) return;

    const prev = renderedReplayStateRef.current;
    if (
      prev.active === replayActive &&
      prev.selecting === replaySelecting &&
      prev.cutTime === replayCutTime
    ) {
      return;
    }

    const fullCandles = useMarketStore.getState().candles;
    const visibleCandles = getVisibleCandlesForReplay(
      fullCandles,
      replayActive,
      replayCutTime,
      replaySelecting,
    );

    const isIncrementalStep =
      replayActive &&
      !replaySelecting &&
      replayCutTime !== null &&
      prev.active &&
      !prev.selecting &&
      prev.cutTime !== null &&
      replayCutTime > prev.cutTime &&
      visibleCandles.length >= 2 &&
      visibleCandles[visibleCandles.length - 2].time === prev.lastRenderedTime;

    if (isIncrementalStep) {
      const nextBar = visibleCandles[visibleCandles.length - 1];
      const logicalRange = chart.timeScale().getVisibleLogicalRange();
      haTrackerRef.current = updateSeriesSingleCandle(
        series,
        seriesChartTypeRef.current,
        nextBar,
        haTrackerRef.current,
      );
      lastBarTimeRef.current = nextBar.time;
      renderedReplayStateRef.current = {
        active: replayActive,
        selecting: replaySelecting,
        cutTime: replayCutTime,
        lastRenderedTime: nextBar.time,
      };

      if (logicalRange) {
        const newIdx = visibleCandles.length - 1;
        const prevIdx = newIdx - 1;
        if (prevIdx <= logicalRange.to + 1 && newIdx > logicalRange.to - 2) {
          chart.timeScale().setVisibleLogicalRange({
            from: logicalRange.from + 1,
            to: logicalRange.to + 1,
          });
        }
      }
      drawingManagerRef.current?.syncFromStore();
      return;
    }

    const logicalRange = chart.timeScale().getVisibleLogicalRange();
    haTrackerRef.current = setSeriesDataset(
      series,
      seriesChartTypeRef.current,
      visibleCandles,
    );
    lastBarTimeRef.current =
      visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1].time : 0;
    renderedReplayStateRef.current = {
      active: replayActive,
      selecting: replaySelecting,
      cutTime: replayCutTime,
      lastRenderedTime: lastBarTimeRef.current,
    };

    if (logicalRange && visibleCandles.length > 0) {
      const lastIdx = visibleCandles.length - 1;
      if (lastIdx < logicalRange.from + 2) {
        const span = Math.max(20, logicalRange.to - logicalRange.from);
        chart.timeScale().setVisibleLogicalRange({
          from: lastIdx - span * 0.75,
          to: lastIdx + span * 0.25,
        });
      } else {
        chart.timeScale().setVisibleLogicalRange(logicalRange);
      }
    }
    drawingManagerRef.current?.syncFromStore();
  }, [replayActive, replaySelecting, replayCutTime, instrumentId, timeframe]);

  // Bar Replay automatic playback timer (1x = 1 candle/sec of the current timeframe)
  const hasReplayCut = replayCutTime !== null;
  useEffect(() => {
    if (!replayActive || replaySelecting || !replayPlaying || !hasReplayCut) return;

    const intervalMs = getReplayIntervalMs(replaySpeed);
    const timer = window.setInterval(() => {
      const marketState = useMarketStore.getState();
      if (marketState.candlesLoading) return;
      useReplayStore.getState().stepForward(marketState.candles);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [replayActive, replaySelecting, replayPlaying, replaySpeed, hasReplayCut]);

  // Bar Replay blue scissor bar selector overlay
  useEffect(() => {
    if (!replayActive || !replaySelecting) {
      setReplayHover(null);
      return;
    }

    const container = containerRef.current;
    const chart = chartRef.current;
    if (!container || !chart) return;

    let pointerDownPt: { x: number; y: number } | null = null;

    const resolveHoverAt = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const plotWidth = chart.timeScale().width();
      const plotHeight = Math.max(0, container.clientHeight - 26);

      if (x < 0 || x > plotWidth || y < 0 || y > plotHeight) {
        return null;
      }

      const fullCandles = useMarketStore.getState().candles;
      if (fullCandles.length === 0) return null;

      const rawTime = screenXToTime(x, chart, fullCandles, timeframe);
      if (rawTime === null) return null;

      const snapped = findNearestCandleByTime(fullCandles, rawTime);
      if (!snapped) return null;

      const snappedX = timeToScreenX(snapped.time, chart, fullCandles, timeframe) ?? x;
      return {
        x: Math.max(0, Math.min(plotWidth, snappedX)),
        y: Math.max(18, Math.min(plotHeight - 28, y)),
        plotWidth,
        plotHeight,
        timeSec: snapped.time,
        label: formatReplayCutDate(snapped.time, timeframe),
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest('[data-chart-ui="true"]')) {
        setReplayHover(null);
        return;
      }
      setReplayHover(resolveHoverAt(e.clientX, e.clientY));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if ((e.target as HTMLElement | null)?.closest('[data-chart-ui="true"]')) {
        pointerDownPt = null;
        return;
      }
      const rect = container.getBoundingClientRect();
      pointerDownPt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPt || e.button !== 0) {
        pointerDownPt = null;
        return;
      }
      const rect = container.getBoundingClientRect();
      const upX = e.clientX - rect.left;
      const upY = e.clientY - rect.top;
      const dist = Math.hypot(upX - pointerDownPt.x, upY - pointerDownPt.y);
      pointerDownPt = null;

      if (dist >= 5) return;
      const resolved = resolveHoverAt(e.clientX, e.clientY);
      if (!resolved) return;

      useReplayStore.getState().cutAtTime(resolved.timeSec);
      setReplayHover(null);
    };

    const onPointerLeave = () => {
      setReplayHover(null);
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointerleave', onPointerLeave);

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [replayActive, replaySelecting, timeframe]);

  // Global keyboard shortcuts for drawings & Bar Replay (Esc, Space, Delete/Backspace, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      const inst = useChartStore.getState().instrumentId;
      const tf = useChartStore.getState().timeframe;
      const key = getDrawingChartKey(inst, tf);
      const dStore = useDrawingStore.getState();
      const replay = useReplayStore.getState();

      if (e.key === 'Enter' && drawingManagerRef.current?.commitDraft()) {
        e.preventDefault();
        return;
      }

      if (e.key === 'Escape') {
        if (replay.active && replay.selecting) {
          replay.cancelSelectMode();
          return;
        }
        drawingManagerRef.current?.cancelDraft();
        drawingManagerRef.current?.clearMeasurement();
        if (dStore.activeTool !== 'crosshair' && dStore.activeTool !== 'cursor') {
          dStore.setCursorVariant('crosshair');
        } else {
          dStore.selectDrawing(null);
        }
        return;
      }

      if (e.code === 'Space' && replay.active && !replay.selecting && replay.cutTime !== null) {
        e.preventDefault();
        replay.togglePlay();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && dStore.selectedDrawingId) {
        e.preventDefault();
        dStore.deleteDrawing(key, dStore.selectedDrawingId);
        return;
      }

      const isMod = e.ctrlKey || e.metaKey;
      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          dStore.redo(key);
        } else {
          dStore.undo(key);
        }
        return;
      }

      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        dStore.redo(key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Subscribe directly to live WebSocket candle updates without re-rendering ChartCanvas
  useEffect(() => {
    const scheduleIndicatorRecalc = () => {
      const hasEnabled = useIndicatorStore.getState().activeIndicators.some((i) => i.enabled);
      if (!hasEnabled || indicatorLiveThrottleRef.current !== null) return;
      indicatorLiveThrottleRef.current = window.setTimeout(() => {
        indicatorLiveThrottleRef.current = null;
        setIndicatorTickNonce((n) => n + 1);
      }, 100);
    };

    const unsubscribe = wsClient.onMessage((msg) => {
      const chart = chartRef.current;
      const series = seriesRef.current;
      if (!chart || !series) return;

      const currentInstrument = useChartStore.getState().instrumentId;
      const currentTimeframe = useChartStore.getState().timeframe;
      const currentChartType = seriesChartTypeRef.current;
      const expectedKey = `${currentInstrument}:${currentTimeframe}`;

      if (readySeriesKeyRef.current !== expectedKey) return;

      // Freeze chart series updates while Bar Replay is cut so live ticks buffer cleanly behind replay
      const replay = useReplayStore.getState();
      if (replay.active && !replay.selecting && replay.cutTime !== null) {
        return;
      }

      if (msg.type === 'candle_update') {
        if (msg.instrument !== currentInstrument || msg.timeframe !== currentTimeframe) {
          return;
        }
        if (msg.candle.time < lastBarTimeRef.current) {
          return;
        }
        haTrackerRef.current = updateSeriesSingleCandle(
          series,
          currentChartType,
          msg.candle,
          haTrackerRef.current,
        );
        lastBarTimeRef.current = Math.max(lastBarTimeRef.current, msg.candle.time);
        scheduleIndicatorRecalc();
        return;
      }

      if (msg.type === 'candle_reconcile') {
        if (msg.instrument !== currentInstrument || msg.timeframe !== currentTimeframe) {
          return;
        }
        if (msg.candles.length === 0) return;

        const touchesOlderBar = msg.candles.some((c) => c.time < lastBarTimeRef.current);
        if (!touchesOlderBar && currentChartType !== 'heikin_ashi') {
          for (const bar of msg.candles) {
            if (bar.time >= lastBarTimeRef.current) {
              haTrackerRef.current = updateSeriesSingleCandle(
                series,
                currentChartType,
                bar,
                haTrackerRef.current,
              );
              lastBarTimeRef.current = Math.max(lastBarTimeRef.current, bar.time);
            }
          }
          scheduleIndicatorRecalc();
          return;
        }

        const logicalRange = chart.timeScale().getVisibleLogicalRange();
        const merged = reconcileCandlesInSeries(
          useMarketStore.getState().candles,
          msg.candles,
        );
        haTrackerRef.current = setSeriesDataset(series, currentChartType, merged);
        if (merged.length > 0) {
          lastBarTimeRef.current = merged[merged.length - 1].time;
        }
        if (logicalRange) {
          chart.timeScale().setVisibleLogicalRange(logicalRange);
        }
        scheduleIndicatorRecalc();
      }
    });

    return unsubscribe;
  }, []);

  // Recalculate & render active indicators in isolated Web Worker sandbox
  useEffect(() => {
    const renderer = indicatorRendererRef.current;
    if (!renderer) return;

    if (activeIndicators.length === 0) {
      renderer.syncAll([], {});
      return;
    }

    let cancelled = false;
    const displayCandles = getDisplayCandlesFromStores();

    const runAll = async () => {
      const iStore = useIndicatorStore.getState();

      await Promise.all(
        activeIndicators.map(async (inst) => {
          if (!inst.enabled) return;
          const def = iStore.getDefinitionById(inst.definitionId);
          if (!def) return;

          const result = await indicatorExecutionService.runIndicator({
            instanceId: inst.instanceId,
            language: def.language,
            code: def.code,
            candles: displayCandles,
            inputs: inst.inputs,
          });

          if (!cancelled) {
            useIndicatorStore.getState().setIndicatorResult(inst.instanceId, result);
          }
        }),
      );

      if (cancelled) return;
      const latestState = useIndicatorStore.getState();
      renderer.syncAll(latestState.activeIndicators, latestState.resultsByInstanceId);
    };

    void runAll();

    return () => {
      cancelled = true;
    };
  }, [
    activeIndicators,
    customDefinitions,
    historyLoadNonce,
    activeSeriesKey,
    replayActive,
    replaySelecting,
    replayCutTime,
    indicatorTickNonce,
    instrumentId,
    timeframe,
  ]);

  // Handle explicit Fit Content action
  useEffect(() => {
    if (fitContentNonce === 0) return;
    chartRef.current?.timeScale().fitContent();
  }, [fitContentNonce]);

  // Handle explicit Reset Right Price Scale autoScale action
  useEffect(() => {
    if (resetPriceScaleNonce === 0) return;
    chartRef.current?.priceScale('right').applyOptions({ autoScale: true });
  }, [resetPriceScaleNonce]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        data-testid="chart-canvas-container"
        className={`h-full w-full relative ${replayActive && replaySelecting ? 'cursor-crosshair' : ''}`}
      />

      {magnetSnapDot && !(replayActive && replaySelecting) && (
        <div
          data-testid="magnet-snap-indicator"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border-2 border-sky-400 bg-black/90 shadow-[0_0_8px_rgba(56,189,248,0.85)]"
          style={{
            left: magnetSnapDot.x,
            top: magnetSnapDot.y,
          }}
        />
      )}

      {replayActive && replaySelecting && replayHover && (
        <div
          className="pointer-events-none absolute top-0 left-0 z-10 overflow-hidden"
          style={{
            width: replayHover.plotWidth,
            height: replayHover.plotHeight,
          }}
        >
          {/* Dimmed future region to the right of the blue cut line */}
          <div
            className="absolute top-0"
            style={{
              left: replayHover.x,
              width: Math.max(0, replayHover.plotWidth - replayHover.x),
              height: replayHover.plotHeight,
              backgroundColor:
                settings.theme === 'dark' ? 'rgba(0, 0, 0, 0.56)' : 'rgba(255, 255, 255, 0.58)',
            }}
          />

          {/* Vertical blue cut line */}
          <div
            className="absolute top-0"
            style={{
              left: replayHover.x - 1,
              width: 2,
              height: replayHover.plotHeight,
              backgroundColor: '#2962ff',
            }}
          />

          {/* Scissors cursor indicator on the blue cut line */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full border border-blue-400/70 bg-[#0b0b0d]/90 text-[#e5e7eb] shadow-lg"
            style={{
              left: replayHover.x,
              top: replayHover.y,
            }}
          >
            <Scissors className="h-3.5 w-3.5" />
          </div>

          {/* Blue date/time pill above the time axis */}
          <div
            className="absolute -translate-x-1/2 whitespace-nowrap rounded bg-[#2962ff] px-2 py-0.5 text-[10px] font-medium text-white shadow"
            style={{
              left: Math.max(68, Math.min(replayHover.plotWidth - 68, replayHover.x)),
              top: Math.max(4, replayHover.plotHeight - 22),
            }}
          >
            {replayHover.label}
          </div>
        </div>
      )}

      {replayActive && replaySelecting && (
        <div
          data-chart-ui="true"
          className="pointer-events-none absolute bottom-9 left-3 z-20 rounded border border-blue-500/40 bg-[#0b0b0d]/90 px-2.5 py-1 text-[11px] font-medium text-blue-300 shadow"
        >
          Click any bar on chart to set Bar Replay start point (Esc to cancel)
        </div>
      )}

      {draftHint && !replaySelecting && (
        <div
          data-chart-ui="true"
          className="pointer-events-none absolute bottom-8 left-3 z-20 rounded border border-[#2a2a32] bg-[#0b0b0d]/90 px-2.5 py-1 text-[11px] font-medium text-[#d1d4dc] shadow"
        >
          {draftHint}
        </div>
      )}

      {/* Bottom-left CandleX Canvas Watermark Logo */}
      <img
        src="/assets/CandleX%20CX%20Monogram%20Logo.png"
        alt="CandleX"
        draggable={false}
        data-testid="canvas-watermark-logo"
        className="pointer-events-none select-none absolute bottom-7 left-2 z-[5] h-14 w-auto object-contain"
      />

      <DrawingObjectsPopover />
      <DrawingToolbarFloating />
      <QuickToolsBar />
      <ReplayBarFloating />
      <TextAnnotationEditor />

      {/* Compact Bottom-Right Scale Controls (Auto, Log, %, Reset) */}
      <div
        data-chart-ui="true"
        className="absolute bottom-8 right-20 z-10 flex items-center gap-0.5 rounded border border-[#222226] bg-black/85 px-1 py-0.5 text-[10px] font-medium backdrop-blur-[2px]"
        aria-label="Price scale controls"
      >
        <button
          type="button"
          onClick={toggleAutoScale}
          title="Toggle Auto-Fit Price Scale"
          className={`rounded px-1.5 py-0.5 transition-colors ${
            settings.autoScale
              ? 'bg-[#1c1c21] text-white'
              : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
          }`}
        >
          A
        </button>
        <button
          type="button"
          onClick={() =>
            setPriceScaleMode(
              settings.priceScaleMode === 'logarithmic' ? 'normal' : 'logarithmic',
            )
          }
          title="Toggle Logarithmic Price Scale"
          className={`rounded px-1.5 py-0.5 transition-colors ${
            settings.priceScaleMode === 'logarithmic'
              ? 'bg-[#1c1c21] text-white'
              : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
          }`}
        >
          L
        </button>
        <button
          type="button"
          onClick={() =>
            setPriceScaleMode(
              settings.priceScaleMode === 'percentage' ? 'normal' : 'percentage',
            )
          }
          title="Toggle Percentage Price Scale"
          className={`rounded px-1.5 py-0.5 transition-colors ${
            settings.priceScaleMode === 'percentage'
              ? 'bg-[#1c1c21] text-white'
              : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
          }`}
        >
          %
        </button>
        <button
          type="button"
          onClick={resetChartView}
          title="Reset Chart View & Auto-Fit"
          className="rounded px-1.5 py-0.5 text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
