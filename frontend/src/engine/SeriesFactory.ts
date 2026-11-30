import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { Candle, ChartSettings, ChartType, Instrument } from '@charting/shared';

export type MainSeriesApi =
  | ISeriesApi<'Candlestick'>
  | ISeriesApi<'Bar'>
  | ISeriesApi<'Line'>
  | ISeriesApi<'Area'>;

export function computeHeikinAshi(candles: Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const result: Candle[] = new Array(candles.length);

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const prev = i > 0 ? result[i - 1] : null;
    const haOpen = prev ? (prev.open + prev.close) / 2 : (c.open + c.close) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);

    result[i] = {
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: c.volume,
      complete: c.complete,
    };
  }

  return result;
}

export function createMainSeries(
  chart: IChartApi,
  chartType: ChartType,
  settings: ChartSettings,
  instrument?: Instrument,
): MainSeriesApi {
  const priceFormat = instrument
    ? {
        type: 'price' as const,
        precision: instrument.displayPrecision,
        minMove: instrument.minMove,
      }
    : undefined;

  switch (chartType) {
    case 'bar':
      return chart.addSeries(BarSeries, {
        upColor: settings.bullColor,
        downColor: settings.bearColor,
        priceFormat,
      });

    case 'line':
      return chart.addSeries(LineSeries, {
        color: settings.bullColor,
        lineWidth: 2,
        priceFormat,
      });

    case 'area':
      return chart.addSeries(AreaSeries, {
        lineColor: settings.bullColor,
        topColor: `${settings.bullColor}44`,
        bottomColor: `${settings.bullColor}05`,
        lineWidth: 2,
        priceFormat,
      });

    case 'heikin_ashi':
    case 'candlestick':
    default:
      return chart.addSeries(CandlestickSeries, {
        upColor: settings.bullColor,
        downColor: settings.bearColor,
        borderUpColor: settings.bullColor,
        borderDownColor: settings.bearColor,
        wickUpColor: settings.bullColor,
        wickDownColor: settings.bearColor,
        priceLineVisible: true,
        lastValueVisible: true,
        priceFormat,
      });
  }
}

export function setMainSeriesData(
  series: MainSeriesApi,
  chartType: ChartType,
  candles: Candle[],
): void {
  if (chartType === 'line' || chartType === 'area') {
    series.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.close,
      })),
    );
    return;
  }

  const source = chartType === 'heikin_ashi' ? computeHeikinAshi(candles) : candles;
  (series as ISeriesApi<'Candlestick' | 'Bar'>).setData(
    source.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    })),
  );
}