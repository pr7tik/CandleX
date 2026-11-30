import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import type { Candle, ChartDrawing } from '@charting/shared';
import {
  DEFAULT_FIB_EXTENSION_LEVELS,
  DEFAULT_FIB_RETRACEMENT_LEVELS,
  projectPoint,
  type ScreenPoint,
} from './geometry';

type CanvasTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

export interface DrawingRenderState {
  drawings: ChartDrawing[];
  draftDrawing: ChartDrawing | null;
  selectedId: string | null;
  candles: Candle[];
  barStepSeconds: number;
  pricePrecision: number;
}

class DrawingsPaneRenderer implements IPrimitivePaneRenderer {
  private readonly getChart: () => IChartApi | null;
  private readonly getSeries: () => ISeriesApi<SeriesType> | null;
  private readonly getState: () => DrawingRenderState;

  constructor(
    getChart: () => IChartApi | null,
    getSeries: () => ISeriesApi<SeriesType> | null,
    getState: () => DrawingRenderState,
  ) {
    this.getChart = getChart;
    this.getSeries = getSeries;
    this.getState = getState;
  }

  public draw(target: CanvasTarget): void {
    const chart = this.getChart();
    const series = this.getSeries();
    if (!chart || !series) return;

    const state = this.getState();

    target.useBitmapCoordinateSpace(({ context: ctx, horizontalPixelRatio: hpr, verticalPixelRatio: vpr, bitmapSize }) => {
      ctx.save();
      ctx.scale(hpr, vpr);
      const width = bitmapSize.width / hpr;
      const height = bitmapSize.height / vpr;

      for (const drawing of state.drawings) {
        if (!drawing.visible) continue;
        this.renderDrawing(
          ctx,
          chart,
          series,
          state,
          drawing,
          drawing.id === state.selectedId,
          false,
          width,
          height,
        );
      }

      if (state.draftDrawing) {
        this.renderDrawing(
          ctx,
          chart,
          series,
          state,
          state.draftDrawing,
          true,
          true,
          width,
          height,
        );
      }

      ctx.restore();
    });
  }

  private renderDrawing(
    ctx: CanvasRenderingContext2D,
    chart: IChartApi,
    series: ISeriesApi<SeriesType>,
    state: DrawingRenderState,
    d: ChartDrawing,
    isSelected: boolean,
    isDraft: boolean,
    width: number,
    height: number,
  ): void {
    const pts: ScreenPoint[] = [];
    for (const pt of d.points) {
      const sp = projectPoint(chart, series, state.candles, state.barStepSeconds, pt);
      if (!sp) return;
      pts.push(sp);
    }
    if (pts.length === 0) return;

    ctx.save();
    ctx.strokeStyle = d.style.color;
    ctx.fillStyle = d.style.color;
    ctx.lineWidth = d.style.lineWidth;
    if (isDraft) ctx.setLineDash([5, 4]);

    switch (d.toolType) {
      case 'trendline': {
        if (pts.length < 2) break;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        break;
      }

      case 'hline': {
        const y = pts[0].y;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();

        // Price pill on right edge
        const label = d.points[0].price.toFixed(state.pricePrecision);
        ctx.font = '11px sans-serif';
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = d.style.color;
        ctx.fillRect(width - tw - 4, y - 10, tw, 20);
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, width - tw + 1, y);
        break;
      }

      case 'vline': {
        const x = pts[0].x;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
        break;
      }

      case 'rectangle': {
        if (pts.length < 2) break;
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.abs(pts[1].y - pts[0].y);

        ctx.save();
        ctx.globalAlpha = d.style.fillOpacity ?? 0.14;
        ctx.fillRect(x, y, w, h);
        ctx.restore();

        ctx.strokeRect(x, y, w, h);
        break;
      }

      case 'fib_retracement': {
        if (pts.length < 2) break;
        const levels = d.style.fibLevels ?? DEFAULT_FIB_RETRACEMENT_LEVELS;
        const x0 = Math.min(pts[0].x, pts[1].x);
        const x1 = Math.max(pts[0].x, pts[1].x, x0 + 90);
        const p0 = d.points[0].price;
        const p1 = d.points[1].price;

        // Guide diagonal
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        ctx.restore();

        ctx.font = '11px sans-serif';
        ctx.textBaseline = 'bottom';

        for (const lvl of levels) {
          const price = p1 + (p0 - p1) * lvl;
          const y = series.priceToCoordinate(price);
          if (y === null) continue;

          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x1, y);
          ctx.stroke();

          const label = `${(lvl * 100).toFixed(1)}% (${price.toFixed(state.pricePrecision)})`;
          ctx.fillText(label, x0 + 4, y - 2);
        }
        break;
      }

      case 'fib_extension': {
        if (pts.length >= 2) {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          if (pts.length >= 3) {
            ctx.lineTo(pts[2].x, pts[2].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        if (pts.length >= 3) {
          const levels = d.style.fibLevels ?? DEFAULT_FIB_EXTENSION_LEVELS;
          const swing = d.points[1].price - d.points[0].price;
          const x0 = pts[2].x;
          const x1 = Math.max(x0 + 140, pts[1].x + 60);

          ctx.font = '11px sans-serif';
          ctx.textBaseline = 'bottom';

          for (const lvl of levels) {
            const price = d.points[2].price + swing * lvl;
            const y = series.priceToCoordinate(price);
            if (y === null) continue;

            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();

            const label = `Ext ${lvl.toFixed(3)} (${price.toFixed(state.pricePrecision)})`;
            ctx.fillText(label, x0 + 4, y - 2);
          }
        }
        break;
      }

      case 'text': {
        const text = d.style.text || 'Annotation';
        const fontSize = d.style.fontSize ?? 12;
        ctx.font = `500 ${fontSize}px sans-serif`;
        const metrics = ctx.measureText(text);
        const padX = 7;
        const boxW = metrics.width + padX * 2;
        const boxH = fontSize + 10;

        ctx.fillStyle = 'rgba(19, 23, 34, 0.85)';
        ctx.fillRect(pts[0].x, pts[0].y - boxH / 2, boxW, boxH);
        ctx.strokeRect(pts[0].x, pts[0].y - boxH / 2, boxW, boxH);

        ctx.fillStyle = d.style.color;
        ctx.textBaseline = 'middle';
        ctx.fillText(text, pts[0].x + padX, pts[0].y);
        break;
      }
    }

    // Draw selection anchor handles
    if (isSelected && !isDraft) {
      ctx.setLineDash([]);
      for (const sp of pts) {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#131722';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = d.locked ? '#787b86' : '#ffffff';
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

class DrawingsPaneView implements IPrimitivePaneView {
  private readonly rendererInstance: DrawingsPaneRenderer;

  constructor(renderer: DrawingsPaneRenderer) {
    this.rendererInstance = renderer;
  }

  public zOrder(): 'top' {
    return 'top';
  }

  public renderer(): IPrimitivePaneRenderer {
    return this.rendererInstance;
  }
}

export class DrawingsPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApi | null = null;
  private series: ISeriesApi<SeriesType> | null = null;
  private requestUpdateFn: (() => void) | null = null;
  private state: DrawingRenderState = {
    drawings: [],
    draftDrawing: null,
    selectedId: null,
    candles: [],
    barStepSeconds: 3600,
    pricePrecision: 5,
  };

  private readonly paneView: DrawingsPaneView;

  constructor() {
    const renderer = new DrawingsPaneRenderer(
      () => this.chart,
      () => this.series,
      () => this.state,
    );
    this.paneView = new DrawingsPaneView(renderer);
  }

  public attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.series = param.series;
    this.requestUpdateFn = param.requestUpdate;
    this.requestUpdateFn();
  }

  public detached(): void {
    this.chart = null;
    this.series = null;
    this.requestUpdateFn = null;
  }

  public paneViews(): readonly IPrimitivePaneView[] {
    return [this.paneView];
  }

  public setState(next: Partial<DrawingRenderState>): void {
    this.state = { ...this.state, ...next };
    this.requestUpdateFn?.();
  }

  public getState(): DrawingRenderState {
    return this.state;
  }
}