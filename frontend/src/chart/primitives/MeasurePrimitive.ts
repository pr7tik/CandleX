import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import {
  findInstrumentMeta,
  type Candle,
  type DrawingAnchor,
  type Timeframe,
} from '@candlex/shared';
import { computeMeasurementStats } from '../measureStats';
import { timeToScreenX } from './coordinateUtils';

export interface ActiveMeasurement {
  anchorA: DrawingAnchor;
  anchorB: DrawingAnchor;
  locked: boolean;
}

export interface MeasureContextProviders {
  getInstrument: () => string;
  getTimeframe: () => Timeframe;
  getCandles: () => readonly Candle[];
}

function drawOpenArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x - size * Math.cos(angle - Math.PI / 5), y - size * Math.sin(angle - Math.PI / 5));
  ctx.lineTo(x, y);
  ctx.lineTo(x - size * Math.cos(angle + Math.PI / 5), y - size * Math.sin(angle + Math.PI / 5));
  ctx.stroke();
}

export class MeasurePrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdateCallback: (() => void) | null = null;
  private measurement: ActiveMeasurement | null = null;

  constructor(private readonly providers: MeasureContextProviders) {}

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.series = param.series;
    this.requestUpdateCallback = param.requestUpdate;
  }

  detached(): void {
    this.chart = null;
    this.series = null;
    this.requestUpdateCallback = null;
  }

  setMeasurement(measurement: ActiveMeasurement | null): void {
    this.measurement = measurement
      ? {
          anchorA: { ...measurement.anchorA },
          anchorB: { ...measurement.anchorB },
          locked: measurement.locked,
        }
      : null;
    this.requestUpdateCallback?.();
  }

  paneViews(): readonly IPrimitivePaneView[] {
    if (!this.measurement) return [];
    const measurement = this.measurement;

    const renderer: IPrimitivePaneRenderer = {
      draw: (target) => {
        if (!this.chart || !this.series) return;

        target.useMediaCoordinateSpace((scope) => {
          const ctx = scope.context;
          const candles = this.providers.getCandles();
          const timeframe = this.providers.getTimeframe();
          const instrument = this.providers.getInstrument();
          const meta = findInstrumentMeta(instrument);
          const precision = meta?.displayPrecision ?? 5;
          const pipLocation = meta?.pipLocation ?? -4;

          const x1 = timeToScreenX(measurement.anchorA.time, this.chart!, candles, timeframe);
          const x2 = timeToScreenX(measurement.anchorB.time, this.chart!, candles, timeframe);
          const y1 = this.series!.priceToCoordinate(measurement.anchorA.price);
          const y2 = this.series!.priceToCoordinate(measurement.anchorB.price);

          if (x1 === null || x2 === null || y1 === null || y2 === null) return;

          const stats = computeMeasurementStats({
            anchorA: measurement.anchorA,
            anchorB: measurement.anchorB,
            candles,
            timeframe,
            precision,
            pipLocation,
          });

          const accent = stats.isPositive ? '#2962ff' : '#f23645';
          const fill = stats.isPositive
            ? 'rgba(41, 98, 255, 0.16)'
            : 'rgba(242, 54, 69, 0.16)';

          const leftX = Math.min(x1, x2);
          const rightX = Math.max(x1, x2);
          const topY = Math.min(y1, y2);
          const bottomY = Math.max(y1, y2);
          const width = rightX - leftX;
          const height = bottomY - topY;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;

          ctx.save();

          // 1. Shaded measure region
          ctx.fillStyle = fill;
          ctx.fillRect(leftX, topY, Math.max(1, width), Math.max(1, height));

          // 2. Vertical & Horizontal directional cross-arrows inside region
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.25;

          if (Math.abs(y2 - y1) >= 4) {
            ctx.beginPath();
            ctx.moveTo(midX, y1);
            ctx.lineTo(midX, y2);
            ctx.stroke();
            const vertAngle = y2 <= y1 ? -Math.PI / 2 : Math.PI / 2;
            drawOpenArrowHead(ctx, midX, y2, vertAngle, 5.5);
          }

          if (Math.abs(x2 - x1) >= 4) {
            ctx.beginPath();
            ctx.moveTo(x1, midY);
            ctx.lineTo(x2, midY);
            ctx.stroke();
            const horizAngle = x2 >= x1 ? 0 : Math.PI;
            drawOpenArrowHead(ctx, x2, midY, horizAngle, 5.5);
          }

          // 3. TradingView-style 3-line measurement badge
          ctx.font = '600 11.5px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
          const line1W = ctx.measureText(stats.priceLine).width;
          const line2W = ctx.measureText(stats.barsLine).width;
          const line3W = ctx.measureText(stats.volumeLine).width;

          const padX = 12;
          const padY = 7;
          const lineH = 16;
          const boxW = Math.max(line1W, line2W, line3W) + padX * 2;
          const boxH = lineH * 3 + padY * 2;

          const clampedX = Math.max(
            6,
            Math.min(scope.mediaSize.width - boxW - 6, midX - boxW / 2),
          );

          // Place badge above box when measuring up (unless too close to top), else below
          const placeAbove = stats.isPositive ? topY - boxH - 8 >= 6 : bottomY + boxH + 8 > scope.mediaSize.height - 6;
          const boxY = placeAbove
            ? Math.max(6, topY - boxH - 8)
            : Math.min(scope.mediaSize.height - boxH - 6, bottomY + 8);

          ctx.beginPath();
          ctx.roundRect(clampedX, boxY, boxW, boxH, 5);
          ctx.fillStyle = accent;
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const textCenterX = clampedX + boxW / 2;
          ctx.fillText(stats.priceLine, textCenterX, boxY + padY + lineH * 0.5);
          ctx.fillText(stats.barsLine, textCenterX, boxY + padY + lineH * 1.5);
          ctx.fillText(stats.volumeLine, textCenterX, boxY + padY + lineH * 2.5);

          ctx.restore();
        });
      },
    };

    const view: IPrimitivePaneView = {
      zOrder: (): PrimitivePaneViewZOrder => 'top',
      renderer: () => renderer,
    };

    return [view];
  }
}
