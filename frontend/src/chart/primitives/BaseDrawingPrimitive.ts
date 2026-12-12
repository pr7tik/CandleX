import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitiveAxisView,
  ISeriesPrimitiveBase,
  PrimitiveHoveredItem,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import type { Candle, ChartTimezoneSetting, DrawingObject, Timeframe } from '@candlex/shared';
import {
  anchorToScreen,
  hitTestAnchorHandles,
  hitTestDrawingGeometry,
  type ScreenPoint,
} from './coordinateUtils';

export interface PrimitiveContextProviders {
  getCandles: () => readonly Candle[];
  getTimeframe: () => Timeframe;
  isGloballyHidden: () => boolean;
  isGloballyLocked?: () => boolean;
  getShowPositionProgressLine?: () => boolean;
  getTimezone?: () => ChartTimezoneSetting;
}

class GenericPaneView implements IPrimitivePaneView {
  constructor(private readonly rendererFactory: () => IPrimitivePaneRenderer | null) {}

  zOrder(): PrimitivePaneViewZOrder {
    return 'top';
  }

  renderer(): IPrimitivePaneRenderer | null {
    return this.rendererFactory();
  }
}

export abstract class BaseDrawingPrimitive implements ISeriesPrimitiveBase<SeriesAttachedParameter<Time>> {
  protected chart: IChartApiBase<Time> | null = null;
  protected series: ISeriesApi<SeriesType, Time> | null = null;
  protected requestUpdate: (() => void) | null = null;
  protected screenPoints: ScreenPoint[] = [];

  private readonly _paneView: IPrimitivePaneView;
  private readonly _paneViews: readonly IPrimitivePaneView[];

  constructor(
    protected drawing: DrawingObject,
    protected isSelected: boolean,
    protected readonly providers: PrimitiveContextProviders,
    protected isHovered = false,
  ) {
    this._paneView = new GenericPaneView(() => this.createRenderer());
    this._paneViews = [this._paneView];
  }

  getDrawingId(): string {
    return this.drawing.id;
  }

  getDrawing(): DrawingObject {
    return this.drawing;
  }

  getIsSelected(): boolean {
    return this.isSelected;
  }

  getScreenPoints(): readonly ScreenPoint[] {
    return this.screenPoints;
  }

  getHandleScreenPoints(): readonly ScreenPoint[] {
    return this.screenPoints;
  }

  setState(drawing: DrawingObject, isSelected: boolean, isHovered = this.isHovered): void {
    this.drawing = drawing;
    this.isSelected = isSelected;
    this.isHovered = isHovered;
    this.updateAllViews();
    this.requestUpdate?.();
  }

  setHovered(isHovered: boolean): void {
    if (this.isHovered === isHovered) return;
    this.isHovered = isHovered;
    this.requestUpdate?.();
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
    this.updateAllViews();
  }

  detached(): void {
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
    this.screenPoints = [];
  }

  updateAllViews(): void {
    if (!this.chart || !this.series) {
      this.screenPoints = [];
      return;
    }
    const candles = this.providers.getCandles();
    const timeframe = this.providers.getTimeframe();
    const resolved: ScreenPoint[] = [];

    for (const anchor of this.drawing.anchors) {
      const pt = anchorToScreen(anchor, this.chart, this.series, candles, timeframe);
      if (!pt) {
        this.screenPoints = [];
        return;
      }
      resolved.push(pt);
    }

    this.screenPoints = resolved;
    this.onViewsUpdated();
  }

  protected onViewsUpdated(): void {
    // Subclasses can refresh axis views here
  }

  paneViews(): readonly IPrimitivePaneView[] {
    if (!this.isRenderable()) return [];
    return this._paneViews;
  }

  priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return [];
  }

  timeAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return [];
  }

  hitTest(x: number, y: number): PrimitiveHoveredItem | null {
    if (!this.isRenderable() || !this.series || !this.chart) return null;

    const locked = this.isDrawingLocked();
    if (this.isSelected && !locked) {
      const handleIdx = hitTestAnchorHandles(x, y, this.getHandleScreenPoints(), 8);
      if (handleIdx !== -1) {
        return {
          cursorStyle: 'grab',
          externalId: `${this.drawing.id}:handle:${handleIdx}`,
          zOrder: 'top',
        };
      }
    }

    const paneWidth = this.chart.timeScale().width();
    if (
      hitTestDrawingGeometry(
        x,
        y,
        this.drawing,
        this.screenPoints,
        this.series,
        paneWidth,
      )
    ) {
      return {
        cursorStyle: locked ? 'not-allowed' : 'pointer',
        externalId: this.drawing.id,
        zOrder: 'top',
      };
    }

    return null;
  }

  protected isDrawingLocked(): boolean {
    return this.drawing.locked || Boolean(this.providers.isGloballyLocked?.());
  }

  protected isRenderable(): boolean {
    if (!this.drawing.visible || this.providers.isGloballyHidden()) return false;
    return this.screenPoints.length === this.drawing.anchors.length;
  }

  protected drawSelectionHandles(target: CanvasRenderingTarget2D): void {
    if (!this.isSelected) return;
    const pts = this.screenPoints;
    const locked = this.isDrawingLocked();
    const accent = this.drawing.style.color;

    target.useMediaCoordinateSpace(({ context }) => {
      context.save();
      context.setLineDash([]);
      for (const pt of pts) {
        context.beginPath();
        context.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        context.fillStyle = locked ? '#475569' : '#ffffff';
        context.fill();
        context.lineWidth = 1.75;
        context.strokeStyle = accent;
        context.stroke();
      }
      context.restore();
    });
  }

  protected abstract createRenderer(): IPrimitivePaneRenderer | null;
}
