import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  LineSeries,
  type AreaData,
  type BarData,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { Candle, ChartSettings, ChartType } from '@candlex/shared';

export type MainSeriesApi =
  | ISeriesApi<'Candlestick'>
  | ISeriesApi<'Bar'>
  | ISeriesApi<'Line'>
  | ISeriesApi<'Area'>;

export interface HeikinAshiTracker {
  lastRawTime: number;
  prevHaOpen: number;
  prevHaClose: number;
  currentHaOpen: number;
  currentHaClose: number;
}

function priceFormatFromPrecision(precision: number) {
  const minMove = Number((10 ** -precision).toFixed(precision));
  return {
    type: 'price' as const,
    precision,
    minMove,
  };
}

export function createMainSeries(
  chart: IChartApi,
  chartType: ChartType,
  settings: ChartSettings,
  precision: number,
): MainSeriesApi {
  const priceFormat = priceFormatFromPrecision(precision);

  switch (chartType) {
    case 'bar':
      return chart.addSeries(BarSeries, {
        upColor: settings.bullishColor,
        downColor: settings.bearishColor,
        lastValueVisible: true,
        priceLineVisible: true,
        priceFormat,
      });

    case 'line':
      return chart.addSeries(LineSeries, {
        color: settings.bullishColor,
        lineWidth: 2,
        lastValueVisible: true,
        priceLineVisible: true,
        priceFormat,
      });

    case 'area':
      return chart.addSeries(AreaSeries, {
        lineColor: settings.bullishColor,
        topColor: `${settings.bullishColor}44`,
        bottomColor: `${settings.bullishColor}05`,
        lineWidth: 2,
        lastValueVisible: true,
        priceLineVisible: true,
        priceFormat,
      });

    case 'heikin_ashi':
    case 'candlestick':
    default:
      return chart.addSeries(CandlestickSeries, {
        upColor: settings.bullishColor,
        downColor: settings.bearishColor,
        wickUpColor: settings.bullishWickColor,
        wickDownColor: settings.bearishWickColor,
        borderUpColor: settings.bullishBorderColor,
        borderDownColor: settings.bearishBorderColor,
        lastValueVisible: true,
        priceLineVisible: true,
        priceFormat,
      });
  }
}

export function applySeriesAppearance(
  series: MainSeriesApi,
  chartType: ChartType,
  settings: ChartSettings,
  precision?: number,
): void {
  const priceFormat = precision !== undefined ? priceFormatFromPrecision(precision) : undefined;

  switch (chartType) {
    case 'bar':
      (series as ISeriesApi<'Bar'>).applyOptions({
        upColor: settings.bullishColor,
        downColor: settings.bearishColor,
        ...(priceFormat ? { priceFormat } : {}),
      });
      break;

    case 'line':
      (series as ISeriesApi<'Line'>).applyOptions({
        color: settings.bullishColor,
        ...(priceFormat ? { priceFormat } : {}),
      });
      break;

    case 'area':
      (series as ISeriesApi<'Area'>).applyOptions({
        lineColor: settings.bullishColor,
        topColor: `${settings.bullishColor}44`,
        bottomColor: `${settings.bullishColor}05`,
        ...(priceFormat ? { priceFormat } : {}),
      });
      break;

    case 'heikin_ashi':
    case 'candlestick':
    default:
      (series as ISeriesApi<'Candlestick'>).applyOptions({
        upColor: settings.bullishColor,
        downColor: settings.bearishColor,
        wickUpColor: settings.bullishWickColor,
        wickDownColor: settings.bearishWickColor,
        borderUpColor: settings.bullishBorderColor,
        borderDownColor: settings.bearishBorderColor,
        ...(priceFormat ? { priceFormat } : {}),
      });
      break;
  }
}

export function toHeikinAshiSeries(candles: Candle[]): {
  data: CandlestickData<UTCTimestamp>[];
  tracker: HeikinAshiTracker | null;
} {
  if (candles.length === 0) {
    return { data: [], tracker: null };
  }

  const data: CandlestickData<UTCTimestamp>[] = [];
  let prevHaOpen = (candles[0].open + candles[0].close) / 2;
  let prevHaClose = (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4;
  let beforeLastOpen = prevHaOpen;
  let beforeLastClose = prevHaClose;

  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = i === 0 ? (c.open + c.close) / 2 : (prevHaOpen + prevHaClose) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);

    data.push({
      time: c.time as UTCTimestamp,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
    });

    if (i === candles.length - 1) {
      beforeLastOpen = prevHaOpen;
      beforeLastClose = prevHaClose;
    }
    prevHaOpen = haOpen;
    prevHaClose = haClose;
  }

  const lastRaw = candles[candles.length - 1];
  return {
    data,
    tracker: {
      lastRawTime: lastRaw.time,
      prevHaOpen: beforeLastOpen,
      prevHaClose: beforeLastClose,
      currentHaOpen: prevHaOpen,
      currentHaClose: prevHaClose,
    },
  };
}

export function setSeriesDataset(
  series: MainSeriesApi,
  chartType: ChartType,
  candles: Candle[],
): HeikinAshiTracker | null {
  if (chartType === 'line') {
    const data: LineData<UTCTimestamp>[] = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.close,
    }));
    (series as ISeriesApi<'Line'>).setData(data);
    return null;
  }

  if (chartType === 'area') {
    const data: AreaData<UTCTimestamp>[] = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.close,
    }));
    (series as ISeriesApi<'Area'>).setData(data);
    return null;
  }

  if (chartType === 'bar') {
    const data: BarData<UTCTimestamp>[] = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
    (series as ISeriesApi<'Bar'>).setData(data);
    return null;
  }

  if (chartType === 'heikin_ashi') {
    const { data, tracker } = toHeikinAshiSeries(candles);
    (series as ISeriesApi<'Candlestick'>).setData(data);
    return tracker;
  }

  const data: CandlestickData<UTCTimestamp>[] = candles.map((c) => ({
    time: c.time as UTCTimestamp,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }));
  (series as ISeriesApi<'Candlestick'>).setData(data);
  return null;
}

export function updateSeriesSingleCandle(
  series: MainSeriesApi,
  chartType: ChartType,
  candle: Candle,
  haTracker: HeikinAshiTracker | null,
): HeikinAshiTracker | null {
  if (chartType === 'line') {
    (series as ISeriesApi<'Line'>).update({
      time: candle.time as UTCTimestamp,
      value: candle.close,
    });
    return null;
  }

  if (chartType === 'area') {
    (series as ISeriesApi<'Area'>).update({
      time: candle.time as UTCTimestamp,
      value: candle.close,
    });
    return null;
  }

  if (chartType === 'bar') {
    (series as ISeriesApi<'Bar'>).update({
      time: candle.time as UTCTimestamp,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    });
    return null;
  }

  if (chartType === 'heikin_ashi') {
    const haClose = (candle.open + candle.high + candle.low + candle.close) / 4;
    let prevHaOpen = haTracker?.prevHaOpen ?? (candle.open + candle.close) / 2;
    let prevHaClose = haTracker?.prevHaClose ?? haClose;

    if (haTracker && candle.time > haTracker.lastRawTime) {
      prevHaOpen = haTracker.currentHaOpen;
      prevHaClose = haTracker.currentHaClose;
    }

    const haOpen = haTracker ? (prevHaOpen + prevHaClose) / 2 : (candle.open + candle.close) / 2;
    const haHigh = Math.max(candle.high, haOpen, haClose);
    const haLow = Math.min(candle.low, haOpen, haClose);

    (series as ISeriesApi<'Candlestick'>).update({
      time: candle.time as UTCTimestamp,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
    });

    return {
      lastRawTime: candle.time,
      prevHaOpen,
      prevHaClose,
      currentHaOpen: haOpen,
      currentHaClose: haClose,
    };
  }

  (series as ISeriesApi<'Candlestick'>).update({
    time: candle.time as UTCTimestamp,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  });
  return null;
}
