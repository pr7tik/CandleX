import type {
  ChartDrawing,
  DrawableShapeType,
  DrawingPoint,
  DrawingToolType,
  Timeframe,
} from '@charting/shared';
import { TIMEFRAME_MAP } from '@charting/shared';
import type { ChartController } from '../ChartController';
import { useDrawingStore } from '../../stores/drawing.store';
import { hitTestDrawings, unprojectPoint } from './geometry';

function requiredPointCount(tool: DrawableShapeType): number {
  switch (tool) {
    case 'hline':
    case 'vline':
    case 'text':
      return 1;
    case 'fib_extension':
      return 3;
    case 'trendline':
    case 'rectangle':
    case 'fib_retracement':
    default:
      return 2;
  }
}

function isCreationTool(tool: DrawingToolType): tool is DrawableShapeType {
  return tool !== 'crosshair' && tool !== 'cursor';
}

export class DrawingManager {
  private readonly container: HTMLElement;
  private readonly controller: ChartController;
  private readonly onRequestText: (point: DrawingPoint) => void;

  private instrument = 'EUR_USD';
  private timeframe: Timeframe = '1h';

  private draftPoints: DrawingPoint[] = [];
  private draftTool: DrawableShapeType | null = null;
  private dragMode:
    | {
        type: 'body' | 'handle';
        drawingId: string;
        handleIndex: number;
        startPointer: DrawingPoint;
        originalPoints: DrawingPoint[];
        snapshotBeforeDrag: ChartDrawing[];
        didMove: boolean;
      }
    | null = null;

  constructor(
    container: HTMLElement,
    controller: ChartController,
    onRequestText: (point: DrawingPoint) => void,
  ) {
    this.container = container;
    this.controller = controller;
    this.onRequestText = onRequestText;

    this.container.addEventListener('pointerdown', this.handlePointerDown, true);
    window.addEventListener('pointermove', this.handlePointerMove, true);
    window.addEventListener('pointerup', this.handlePointerUp, true);
  }

  public setScope(instrument: string, timeframe: Timeframe): void {
    this.instrument = instrument;
    this.timeframe = timeframe;
    this.cancelDraft();
  }

  public cancelDraft(): void {
    this.draftPoints = [];
    this.draftTool = null;
    this.controller.setDraftDrawing(null);
  }

  public destroy(): void {
    this.container.removeEventListener('pointerdown', this.handlePointerDown, true);
    window.removeEventListener('pointermove', this.handlePointerMove, true);
    window.removeEventListener('pointerup', this.handlePointerUp, true);
  }

  private getLocalXY(e: PointerEvent): { x: number; y: number } {
    const rect = this.container.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private toDataPoint(x: number, y: number): DrawingPoint | null {
    const store = useDrawingStore.getState();
    return unprojectPoint(
      this.controller.getChart(),
      this.controller.getMainSeries(),
      this.controller.getCandles(),
      TIMEFRAME_MAP[this.timeframe].seconds,
      x,
      y,
      store.magnetEnabled,
    );
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const { x, y } = this.getLocalXY(e);

    // Ignore clicks over the right price scale or bottom time scale
    const chartWidth = this.container.clientWidth;
    const chartHeight = this.container.clientHeight;
    if (x > chartWidth - 60 || y > chartHeight - 28) return;

    const store = useDrawingStore.getState();
    const activeTool = store.activeTool;

    if (isCreationTool(activeTool)) {
      e.stopPropagation();
      const pt = this.toDataPoint(x, y);
      if (!pt) return;

      if (activeTool === 'text') {
        this.onRequestText(pt);
        return;
      }

      const needed = requiredPointCount(activeTool);
      if (needed === 1) {
        this.commitNewDrawing(activeTool, [pt]);
        return;
      }

      this.draftTool = activeTool;
      this.draftPoints = [...this.draftPoints, pt];

      if (this.draftPoints.length >= needed) {
        this.commitNewDrawing(activeTool, this.draftPoints);
        this.draftPoints = [];
        this.draftTool = null;
        this.controller.setDraftDrawing(null);
      } else {
        this.updateDraftPreview(pt);
      }
      return;
    }

    // Cursor / Crosshair mode: hit-test existing drawings
    const drawings = store.getDrawingsForScope(this.instrument, this.timeframe);
    const hit = hitTestDrawings(
      drawings,
      this.controller.getChart(),
      this.controller.getMainSeries(),
      this.controller.getCandles(),
      TIMEFRAME_MAP[this.timeframe].seconds,
      x,
      y,
      chartWidth,
    );

    if (!hit) {
      if (store.selectedDrawingId !== null) {
        store.selectDrawing(null);
      }
      return;
    }

    store.selectDrawing(hit.drawing.id);

    if (hit.drawing.locked) {
      return;
    }

    const startPointer = this.toDataPoint(x, y);
    if (!startPointer) return;

    e.stopPropagation();
    this.dragMode = {
      type: hit.handleIndex !== null ? 'handle' : 'body',
      drawingId: hit.drawing.id,
      handleIndex: hit.handleIndex ?? 0,
      startPointer,
      originalPoints: hit.drawing.points.map((p) => ({ ...p })),
      snapshotBeforeDrag: drawings.map((d) => ({
        ...d,
        points: d.points.map((p) => ({ ...p })),
      })),
      didMove: false,
    };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const { x, y } = this.getLocalXY(e);

    if (this.draftTool && this.draftPoints.length > 0) {
      const pt = this.toDataPoint(x, y);
      if (pt) {
        this.updateDraftPreview(pt);
      }
      return;
    }

    if (!this.dragMode) return;
    e.stopPropagation();

    const currentPt = this.toDataPoint(x, y);
    if (!currentPt) return;

    const store = useDrawingStore.getState();
    let nextPoints: DrawingPoint[];

    if (this.dragMode.type === 'handle') {
      nextPoints = this.dragMode.originalPoints.map((p, idx) =>
        idx === this.dragMode!.handleIndex ? currentPt : p,
      );
    } else {
      const dt = currentPt.time - this.dragMode.startPointer.time;
      const dp = currentPt.price - this.dragMode.startPointer.price;
      nextPoints = this.dragMode.originalPoints.map((p) => ({
        time: p.time + dt,
        price: p.price + dp,
      }));
    }

    this.dragMode.didMove = true;
    store.updateDrawing(
      this.instrument,
      this.timeframe,
      this.dragMode.drawingId,
      { points: nextPoints },
      false,
    );
  };

  private handlePointerUp = (): void => {
    if (!this.dragMode) return;
    if (this.dragMode.didMove) {
      useDrawingStore
        .getState()
        .pushHistorySnapshot(
          this.instrument,
          this.timeframe,
          this.dragMode.snapshotBeforeDrag,
        );
    }
    this.dragMode = null;
  };

  private updateDraftPreview(cursorPt: DrawingPoint): void {
    if (!this.draftTool) return;
    const store = useDrawingStore.getState();
    const preview: ChartDrawing = {
      id: '__draft__',
      instrument: this.instrument,
      timeframe: this.timeframe,
      toolType: this.draftTool,
      points: [...this.draftPoints, cursorPt],
      style: {
        color: store.defaultColor,
        lineWidth: store.defaultLineWidth,
      },
      visible: true,
      locked: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.controller.setDraftDrawing(preview);
  }

  private commitNewDrawing(
    toolType: DrawableShapeType,
    points: DrawingPoint[],
  ): void {
    const store = useDrawingStore.getState();
    const now = Date.now();
    const drawing: ChartDrawing = {
      id: crypto.randomUUID(),
      instrument: this.instrument,
      timeframe: this.timeframe,
      toolType,
      points,
      style: {
        color: store.defaultColor,
        lineWidth: store.defaultLineWidth,
      },
      visible: true,
      locked: false,
      createdAt: now,
      updatedAt: now,
    };
    store.addDrawing(drawing, true);
    store.setActiveTool('cursor');
  }
}