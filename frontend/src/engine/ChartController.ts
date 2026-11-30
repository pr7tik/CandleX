import {
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  type IChartApi,
  type MouseEventParams,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  TIMEFRAME_MAP,
  type Candle,
  type ChartDrawing,
  type ChartSettings,
  type ChartType,
  type CrosshairLineStyle,
  type Instrument,
  type OhlcSnapshot,
  type Timeframe,
} from '@charting/shared';
import type { CrosshairModeSetting } from '../config/constants';
import { DARK_SETTINGS_PRESET } from '../stores/settings.store';
import { DrawingsPrimitive } from './drawings/DrawingsPrimitive';
import {
  computeHeikinAshi,
  createMainSeries,
  setMainSeriesData,
  type MainSeriesApi,
} from './SeriesFactory';

type OhlcListener = (snapshot: OhlcSnapshot | null) => void;

interface IndexedCandle {
  candle: Candle;
  prevClose: number;
}

function mapLineStyle(style: CrosshairLineStyle): LineStyle {
  switch (style) {
    case 'solid':
      return LineStyle.Solid;
    case 'dotted':
      return LineStyle.Dotted;
    case 'dashed':
    default:
      return LineStyle.Dashed;
  }
}

export class ChartController {
  private readonly chart: IChartApi;
  private mainSeries: MainSeriesApi;
  private readonly drawingsPrimitive = new DrawingsPrimitive();

  private chartType: ChartType = 'candlestick';
  private settings: ChartSettings;
  private currentInstrument: Instrument | null = null;
  private currentTimeframe: Timeframe = '1h';

  private readonly candleLookup = new Map<number, IndexedCandle>();
  private orderedCandles: Candle[] = [];
  private latestCandle: IndexedCandle | null = null;
  private isHoveringCrosshair = false;
  private ohlcListener: OhlcListener | null = null;
  private readonly crosshairHandler: (param: MouseEventParams) => void;

  constructor(
    container: HTMLElement,
    initialSettings: ChartSettings = DARK_SETTINGS_PRESET,
  ) {
    this.settings = initialSettings;

    this.chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: initialSettings.bgColor },
        textColor: initialSettings.textColor,
        fontSize: 12,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif',
      },
      grid: {
        vertLines: { color: initialSettings.gridColor, style: LineStyle.Solid },
        horzLines: { color: initialSettings.gridColor, style: LineStyle.Solid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: initialSettings.crosshairColor,
          width: 1,
          style: mapLineStyle(initialSettings.crosshairStyle),
          labelBackgroundColor: '#2a2e39',
        },
        horzLine: {
          color: initialSettings.crosshairColor,
          width: 1,
          style: mapLineStyle(initialSettings.crosshairStyle),
          labelBackgroundColor: '#2a2e39',
        },
      },
      rightPriceScale: {
        visible: true,
        borderColor: initialSettings.gridColor,
        autoScale: true,
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      leftPriceScale: { visible: false },
      timeScale: {
        borderColor: initialSettings.gridColor,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 8,
        barSpacing: 9,
        minBarSpacing: 2,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: { time: true, price: true },
        mouseWheel: true,
        pinch: true,
      },
    });

    // STRICT DEFAULT CHART STATE: Only primary series on Pane 0, zero indicators.
    this.mainSeries = createMainSeries(this.chart, this.chartType, this.settings);
    this.mainSeries.attachPrimitive(this.drawingsPrimitive);

    this.crosshairHandler = (param: MouseEventParams) => {
      if (!this.ohlcListener) return;

      if (
        !param.time ||
        !param.point ||
        param.point.x < 0 ||
        param.point.y < 0
      ) {
        this.isHoveringCrosshair = false;
        this.emitSnapshot(this.latestCandle, false);
        return;
      }

      const bar = param.seriesData.get(this.mainSeries);
      if (!bar || typeof param.time !== 'number') {
        this.isHoveringCrosshair = false;
        this.emitSnapshot(this.latestCandle, false);
        return;
      }

      const indexed = this.candleLookup.get(param.time);
      if (indexed) {
        this.isHoveringCrosshair = true;
        this.emitSnapshot(indexed, true);
      } else {
        this.isHoveringCrosshair = false;
        this.emitSnapshot(this.latestCandle, false);
      }
    };

    this.chart.subscribeCrosshairMove(this.crosshairHandler);
  }

  public subscribeOhlc(listener: OhlcListener): void {
    this.ohlcListener = listener;
    this.emitSnapshot(this.latestCandle, false);
  }

  public setTimeframe(timeframe: Timeframe): void {
    this.currentTimeframe = timeframe;
    this.drawingsPrimitive.setState({
      barStepSeconds: TIMEFRAME_MAP[timeframe].seconds,
    });
  }

  public setCandles(candles: Candle[], instrument: Instrument): void {
    this.currentInstrument = instrument;
    this.candleLookup.clear();
    this.orderedCandles = [...candles];

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const prevClose = i > 0 ? candles[i - 1].close : c.open;
      this.candleLookup.set(c.time, { candle: c, prevClose });
    }

    this.latestCandle =
      candles.length > 0
        ? this.candleLookup.get(candles[candles.length - 1].time) ?? null
        : null;

    this.mainSeries.applyOptions({
      priceFormat: {
        type: 'price',
        precision: instrument.displayPrecision,
        minMove: instrument.minMove,
      },
    });

    setMainSeriesData(this.mainSeries, this.chartType, this.orderedCandles);
    this.drawingsPrimitive.setState({
      candles: this.orderedCandles,
      barStepSeconds: TIMEFRAME_MAP[this.currentTimeframe].seconds,
      pricePrecision: instrument.displayPrecision,
    });

    this.chart.priceScale('right').applyOptions({ autoScale: true });
    this.fitRecentBars(candles.length);
    this.emitSnapshot(this.latestCandle, false);
  }

  public upsertCandle(candle: Candle, provisional: boolean): void {
    const last = this.orderedCandles[this.orderedCandles.length - 1];

    if (!last || candle.time > last.time) {
      const prevClose = last ? last.close : candle.open;
      const entry = { candle, prevClose };
      this.orderedCandles.push(candle);
      this.candleLookup.set(candle.time, entry);
      this.latestCandle = entry;
      this.updateActiveSeriesBar(candle);
    } else if (candle.time === last.time) {
      const prevClose =
        this.orderedCandles.length > 1
          ? this.orderedCandles[this.orderedCandles.length - 2].close
          : candle.open;

      const merged: Candle = provisional
        ? {
            time: candle.time,
            open: last.open,
            high: Math.max(last.high, candle.high),
            low: Math.min(last.low, candle.low),
            close: candle.close,
            volume: last.volume + 1,
            complete: false,
          }
        : candle;

      const entry = { candle: merged, prevClose };
      this.orderedCandles[this.orderedCandles.length - 1] = merged;
      this.candleLookup.set(merged.time, entry);
      this.latestCandle = entry;
      this.updateActiveSeriesBar(merged);
    } else if (!provisional) {
      const idx = this.orderedCandles.findIndex((c) => c.time === candle.time);
      if (idx !== -1) {
        const prevClose = idx > 0 ? this.orderedCandles[idx - 1].close : candle.open;
        this.orderedCandles[idx] = candle;
        this.candleLookup.set(candle.time, { candle, prevClose });

        const savedRange = this.chart.timeScale().getVisibleLogicalRange();
        setMainSeriesData(this.mainSeries, this.chartType, this.orderedCandles);
        if (savedRange) {
          this.chart.timeScale().setVisibleLogicalRange(savedRange);
        }
      }
    }

    this.drawingsPrimitive.setState({ candles: this.orderedCandles });

    if (!this.isHoveringCrosshair) {
      this.emitSnapshot(this.latestCandle, false);
    }
  }

  public setDrawings(drawings: ChartDrawing[], selectedId: string | null): void {
    this.drawingsPrimitive.setState({ drawings, selectedId });
  }

  public setDraftDrawing(draftDrawing: ChartDrawing | null): void {
    this.drawingsPrimitive.setState({ draftDrawing });
  }

  public getChart(): IChartApi {
    return this.chart;
  }

  public getMainSeries(): MainSeriesApi {
    return this.mainSeries;
  }

  public getCandles(): Candle[] {
    return this.orderedCandles;
  }

  public setChartType(nextType: ChartType): void {
    if (this.chartType === nextType) return;
    this.chartType = nextType;

    const savedRange = this.chart.timeScale().getVisibleLogicalRange();
    this.mainSeries.detachPrimitive(this.drawingsPrimitive);
    this.chart.removeSeries(this.mainSeries);

    this.mainSeries = createMainSeries(
      this.chart,
      this.chartType,
      this.settings,
      this.currentInstrument ?? undefined,
    );
    this.mainSeries.attachPrimitive(this.drawingsPrimitive);

    if (this.orderedCandles.length > 0) {
      setMainSeriesData(this.mainSeries, this.chartType, this.orderedCandles);
      if (savedRange) {
        this.chart.timeScale().setVisibleLogicalRange(savedRange);
      }
    }
  }

  public applySettings(nextSettings: ChartSettings): void {
    this.settings = nextSettings;

    this.chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: nextSettings.bgColor },
        textColor: nextSettings.textColor,
      },
      grid: {
        vertLines: { color: nextSettings.gridColor },
        horzLines: { color: nextSettings.gridColor },
      },
      crosshair: {
        vertLine: {
          color: nextSettings.crosshairColor,
          style: mapLineStyle(nextSettings.crosshairStyle),
        },
        horzLine: {
          color: nextSettings.crosshairColor,
          style: mapLineStyle(nextSettings.crosshairStyle),
        },
      },
      rightPriceScale: { borderColor: nextSettings.gridColor },
      timeScale: { borderColor: nextSettings.gridColor },
    });

    if (this.chartType === 'candlestick' || this.chartType === 'heikin_ashi') {
      this.mainSeries.applyOptions({
        upColor: nextSettings.bullColor,
        downColor: nextSettings.bearColor,
        borderUpColor: nextSettings.bullColor,
        borderDownColor: nextSettings.bearColor,
        wickUpColor: nextSettings.bullColor,
        wickDownColor: nextSettings.bearColor,
      });
    } else if (this.chartType === 'bar') {
      this.mainSeries.applyOptions({
        upColor: nextSettings.bullColor,
        downColor: nextSettings.bearColor,
      });
    } else if (this.chartType === 'line') {
      this.mainSeries.applyOptions({ color: nextSettings.bullColor });
    } else if (this.chartType === 'area') {
      this.mainSeries.applyOptions({
        lineColor: nextSettings.bullColor,
        topColor: `${nextSettings.bullColor}44`,
        bottomColor: `${nextSettings.bullColor}05`,
      });
    }
  }

  public setCrosshairMode(mode: CrosshairModeSetting): void {
    this.chart.applyOptions({
      crosshair: {
        mode: mode === 'magnet' ? CrosshairMode.Magnet : CrosshairMode.Normal,
      },
    });
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.chart.resize(Math.floor(width), Math.floor(height));
  }

  public zoomIn(): void {
    this.scaleVisibleRange(0.75);
  }

  public zoomOut(): void {
    this.scaleVisibleRange(1.33);
  }

  public fitContent(): void {
    this.chart.timeScale().fitContent();
    this.chart.priceScale('right').applyOptions({ autoScale: true });
  }

  public resetAutoPriceScale(): void {
    this.chart.priceScale('right').applyOptions({ autoScale: true });
  }

  public destroy(): void {
    this.chart.unsubscribeCrosshairMove(this.crosshairHandler);
    this.mainSeries.detachPrimitive(this.drawingsPrimitive);
    this.ohlcListener = null;
    this.candleLookup.clear();
    this.orderedCandles = [];
    this.chart.remove();
  }

  private updateActiveSeriesBar(candle: Candle): void {
    if (this.chartType === 'line' || this.chartType === 'area') {
      this.mainSeries.update({
        time: candle.time as UTCTimestamp,
        value: candle.close,
      });
      return;
    }

    if (this.chartType === 'heikin_ashi') {
      const ha = computeHeikinAshi(this.orderedCandles);
      const lastHa = ha[ha.length - 1];
      if (lastHa) {
        this.mainSeries.update({
          time: lastHa.time as UTCTimestamp,
          open: lastHa.open,
          high: lastHa.high,
          low: lastHa.low,
          close: lastHa.close,
        });
      }
      return;
    }

    this.mainSeries.update({
      time: candle.time as UTCTimestamp,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    });
  }

  private fitRecentBars(totalBars: number): void {
    if (totalBars === 0) return;
    const visibleBars = Math.min(110, totalBars);
    this.chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, totalBars - visibleBars),
      to: totalBars + 6,
    });
  }

  private scaleVisibleRange(factor: number): void {
    const timeScale = this.chart.timeScale();
    const range = timeScale.getVisibleLogicalRange();
    if (!range) return;

    const currentSpan = range.to - range.from;
    const nextSpan = Math.min(Math.max(currentSpan * factor, 12), 1500);
    timeScale.setVisibleLogicalRange({
      from: range.to - nextSpan,
      to: range.to,
    });
  }

  private emitSnapshot(indexed: IndexedCandle | null, isHovering: boolean): void {
    if (!this.ohlcListener) return;
    if (!indexed) {
      this.ohlcListener(null);
      return;
    }

    const { candle, prevClose } = indexed;
    const change = candle.close - prevClose;
    const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

    this.ohlcListener({
      time: candle.time,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      change,
      changePercent,
      isHovering,
    });
  }
}