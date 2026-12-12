import type { IChartApiBase, ISeriesApi, SeriesType, Time } from 'lightweight-charts';
import {
  getTimeframeConfig,
  type Candle,
  type ChartType,
  type DrawableToolType,
  type DrawingAnchor,
  type DrawingObject,
  type Timeframe,
} from '@candlex/shared';
import { useChartStore } from '../stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../stores/useDrawingStore';
import { useReplayStore } from '../stores/useReplayStore';
import type { BaseDrawingPrimitive, PrimitiveContextProviders } from './primitives/BaseDrawingPrimitive';
import {
  applyRectangleHandleDrag,
  hitTestAnchorHandles,
  resolveMagnetSnapPoint,
  screenToAnchor,
  type RectangleEdgeMap,
} from './primitives/coordinateUtils';
import { createDrawingPrimitive } from './primitives/createDrawingPrimitive';
import { MeasurePrimitive, type ActiveMeasurement } from './primitives/MeasurePrimitive';

function buildDoubleCurveAnchors(
  start: DrawingAnchor,
  end: DrawingAnchor,
): DrawingAnchor[] {
  const dt = end.time - start.time;
  const dp = end.price - start.price;
  const priceAmp = Math.abs(dp) > 1e-6 ? dp * 0.35 : Math.max(start.price * 0.005, 1e-4);
  return [
    start,
    { time: start.time + dt * 0.25, price: start.price + priceAmp },
    { time: start.time + dt * 0.75, price: end.price - priceAmp },
    end,
  ];
}

type DragMode =
  | {
      kind: 'resize-handle';
      drawingId: string;
      handleIndex: number;
      initialAnchors?: DrawingAnchor[];
      rectEdgeMap?: RectangleEdgeMap;
      beforeSnapshot: DrawingObject[];
      moved: boolean;
    }
  | {
      kind: 'move-drawing';
      drawingId: string;
      startAnchor: DrawingAnchor;
      initialAnchors: DrawingAnchor[];
      beforeSnapshot: DrawingObject[];
      moved: boolean;
    };

export interface DrawingManagerCallbacks {
  getInstrument: () => string;
  getTimeframe: () => Timeframe;
  getChartType?: () => ChartType;
  getCandles: () => readonly Candle[];
  onDraftHintChange?: (hint: string | null) => void;
}

export class DrawingManager {
  private readonly primitives = new Map<string, BaseDrawingPrimitive>();
  private draftPrimitive: BaseDrawingPrimitive | null = null;
  private draftDrawing: DrawingObject | null = null;
  private draftStartScreen: { x: number; y: number } | null = null;
  private measurePrimitive: MeasurePrimitive | null = null;
  private activeMeasurement: ActiveMeasurement | null = null;
  private measureStartScreen: { x: number; y: number } | null = null;
  private lastBrushScreenPt: { x: number; y: number } | null = null;
  private dragMode: DragMode | null = null;
  private hoveredDrawingId: string | null = null;
  private lastPointerPoint: { x: number; y: number } | null = null;
  private isShiftPressed = false;
  private disposed = false;

  private readonly providers: PrimitiveContextProviders;

  constructor(
    private readonly container: HTMLElement,
    private readonly chart: IChartApiBase<Time>,
    private series: ISeriesApi<SeriesType, Time>,
    private readonly callbacks: DrawingManagerCallbacks,
  ) {
    this.providers = {
      getCandles: this.callbacks.getCandles,
      getTimeframe: this.callbacks.getTimeframe,
      isGloballyHidden: () => useDrawingStore.getState().hideAllDrawings,
      isGloballyLocked: () => useDrawingStore.getState().lockAllDrawings,
      getShowPositionProgressLine: () =>
        useChartStore.getState().settings.showPositionProgressLine ?? true,
      getTimezone: () => useChartStore.getState().settings.timezone ?? 'UTC-5',
    };

    this.measurePrimitive = new MeasurePrimitive({
      getInstrument: this.callbacks.getInstrument,
      getTimeframe: this.callbacks.getTimeframe,
      getCandles: this.callbacks.getCandles,
    });
    this.series.attachPrimitive(this.measurePrimitive);

    this.container.addEventListener('pointerdown', this.handlePointerDown, { capture: true });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('keydown', this.handleShiftKeyChange);
    window.addEventListener('keyup', this.handleShiftKeyChange);
    this.container.addEventListener('dblclick', this.handleDoubleClick, { capture: true });
  }

  setSeries(nextSeries: ISeriesApi<SeriesType, Time>): void {
    for (const prim of this.primitives.values()) {
      try {
        this.series.detachPrimitive(prim);
      } catch {
        // Ignore if old series already removed
      }
    }
    if (this.draftPrimitive) {
      try {
        this.series.detachPrimitive(this.draftPrimitive);
      } catch {
        // Ignore
      }
    }
    if (this.measurePrimitive) {
      try {
        this.series.detachPrimitive(this.measurePrimitive);
      } catch {
        // Ignore
      }
    }

    this.series = nextSeries;
    for (const prim of this.primitives.values()) {
      this.series.attachPrimitive(prim);
    }
    if (this.draftPrimitive) {
      this.series.attachPrimitive(this.draftPrimitive);
    }
    if (this.measurePrimitive) {
      this.series.attachPrimitive(this.measurePrimitive);
    }
  }

  syncFromStore(): void {
    if (this.disposed) return;

    const instrument = this.callbacks.getInstrument();
    const timeframe = this.callbacks.getTimeframe();
    const chartKey = getDrawingChartKey(instrument, timeframe);
    const store = useDrawingStore.getState();
    const drawings = store.drawingsByChartKey[chartKey] ?? [];
    const selectedId = store.selectedDrawingId;

    const activeIds = new Set(drawings.map((d) => d.id));

    for (const [id, prim] of this.primitives.entries()) {
      if (!activeIds.has(id)) {
        this.series.detachPrimitive(prim);
        this.primitives.delete(id);
      }
    }

    for (const drawing of drawings) {
      const existing = this.primitives.get(drawing.id);
      const isSelected = drawing.id === selectedId;
      if (existing) {
        existing.setState(drawing, isSelected, drawing.id === this.hoveredDrawingId);
      } else {
        const prim = createDrawingPrimitive(drawing, isSelected, this.providers);
        if (drawing.id === this.hoveredDrawingId) {
          prim.setHovered(true);
        }
        this.primitives.set(drawing.id, prim);
        this.series.attachPrimitive(prim);
      }
    }

    this.updateDraftHint();
  }

  clearMeasurement(): void {
    this.activeMeasurement = null;
    this.measureStartScreen = null;
    this.measurePrimitive?.setMeasurement(null);
    this.setChartPanEnabled(true);
    this.updateDraftHint();
  }

  cancelDraft(): void {
    this.dragMode = null;
    if (this.draftPrimitive) {
      this.series.detachPrimitive(this.draftPrimitive);
      this.draftPrimitive = null;
    }
    this.draftDrawing = null;
    this.draftStartScreen = null;
    this.lastBrushScreenPt = null;
    if (this.activeMeasurement && !this.activeMeasurement.locked) {
      this.activeMeasurement = null;
      this.measureStartScreen = null;
      this.measurePrimitive?.setMeasurement(null);
    }
    this.setChartPanEnabled(true);
    this.updateDraftHint();
  }

  commitDraft(): boolean {
    if (!this.draftDrawing) return false;
    if (this.draftDrawing.toolType !== 'path' && this.draftDrawing.toolType !== 'polyline') {
      return false;
    }

    const raw = this.draftDrawing.anchors;
    const deduped: DrawingAnchor[] = [];
    for (const a of raw) {
      const prev = deduped[deduped.length - 1];
      if (!prev || prev.time !== a.time || Math.abs(prev.price - a.price) > 1e-9) {
        deduped.push(a);
      }
    }
    if (deduped.length < 2) {
      this.cancelDraft();
      return false;
    }

    const { instrument, timeframe, toolType } = this.draftDrawing;
    this.cancelDraft();
    const store = useDrawingStore.getState();
    store.createDrawing({
      instrument,
      timeframe,
      toolType,
      anchors: deduped,
    });
    this.resetToolAfterDraw(store);
    return true;
  }

  private resetToolAfterDraw(store = useDrawingStore.getState()): void {
    if (!store.stayInDrawingMode) {
      store.setCursorVariant('crosshair');
    }
  }

  dispose(): void {
    this.disposed = true;
    this.cancelDraft();
    this.container.removeEventListener('pointerdown', this.handlePointerDown, { capture: true });
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleShiftKeyChange);
    window.removeEventListener('keyup', this.handleShiftKeyChange);
    this.container.removeEventListener('dblclick', this.handleDoubleClick, { capture: true });

    for (const prim of this.primitives.values()) {
      try {
        this.series.detachPrimitive(prim);
      } catch {
        // Ignore
      }
    }
    if (this.measurePrimitive) {
      try {
        this.series.detachPrimitive(this.measurePrimitive);
      } catch {
        // Ignore
      }
      this.measurePrimitive = null;
    }
    this.primitives.clear();
  }

  private getLocalPoint(e: PointerEvent | MouseEvent): { x: number; y: number } {
    const rect = this.container.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private isInsidePlotArea(x: number, y: number): boolean {
    const timeScaleWidth = this.chart.timeScale().width();
    const containerHeight = this.container.clientHeight;
    return x >= 0 && x <= timeScaleWidth && y >= 0 && y <= containerHeight - 26;
  }

  private setChartPanEnabled(enabled: boolean): void {
    this.chart.applyOptions({
      handleScroll: {
        pressedMouseMove: enabled,
      },
    });
  }

  private resolveAnchor(
    point: { x: number; y: number },
    timeframe: Timeframe,
    allowMagnet: boolean,
  ): DrawingAnchor | null {
    const candles = this.callbacks.getCandles();
    if (allowMagnet) {
      const store = useDrawingStore.getState();
      if (store.magnetEnabled) {
        const chartType = this.callbacks.getChartType?.() ?? 'candlestick';
        const singleValueOnly = chartType === 'line' || chartType === 'area';
        const snapped = resolveMagnetSnapPoint(
          point,
          this.chart,
          this.series,
          candles,
          timeframe,
          store.magnetIntensity,
          singleValueOnly,
        );
        if (snapped) {
          return snapped.anchor;
        }
      }
    }
    return screenToAnchor(point, this.chart, this.series, candles, timeframe);
  }

  private findHit(x: number, y: number): { drawingId: string; handleIndex: number } | null {
    const instrument = this.callbacks.getInstrument();
    const timeframe = this.callbacks.getTimeframe();
    const chartKey = getDrawingChartKey(instrument, timeframe);
    const store = useDrawingStore.getState();
    const drawings = store.drawingsByChartKey[chartKey] ?? [];
    const selectedId = store.selectedDrawingId;

    // Prioritize resize handle on currently selected or hovered unlocked drawing
    for (const candidateId of [selectedId, this.hoveredDrawingId]) {
      if (!candidateId) continue;
      const candidateDrawing = drawings.find((d) => d.id === candidateId);
      const candidatePrim = this.primitives.get(candidateId);
      if (
        candidateDrawing &&
        !candidateDrawing.locked &&
        !store.lockAllDrawings &&
        candidatePrim &&
        candidateDrawing.visible &&
        !store.hideAllDrawings &&
        candidateDrawing.toolType !== 'brush' &&
        candidateDrawing.toolType !== 'highlighter'
      ) {
        const pts = candidatePrim.getScreenPoints();
        const isPos =
          (candidateDrawing.toolType === 'long_position' ||
            candidateDrawing.toolType === 'short_position') &&
          pts.length === 3;
        const handlePts = isPos
          ? [...pts, { x: Math.max(pts[0].x, pts[1].x, pts[2].x), y: pts[0].y }]
          : candidatePrim.getHandleScreenPoints();
        const handleIndex = hitTestAnchorHandles(x, y, handlePts, 8);
        if (handleIndex !== -1) {
          return { drawingId: candidateId, handleIndex };
        }
      }
    }

    // Reverse order so latest/topmost drawing wins
    for (let i = drawings.length - 1; i >= 0; i -= 1) {
      const prim = this.primitives.get(drawings[i].id);
      if (!prim) continue;
      const hit = prim.hitTest(x, y);
      if (hit) {
        return { drawingId: drawings[i].id, handleIndex: -1 };
      }
    }

    return null;
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (useReplayStore.getState().selecting) return;
    if ((e.target as HTMLElement | null)?.closest('[data-chart-ui="true"]')) {
      return;
    }

    this.isShiftPressed = e.shiftKey;
    const { x, y } = this.getLocalPoint(e);
    this.lastPointerPoint = { x, y };
    if (!this.isInsidePlotArea(x, y)) return;

    const store = useDrawingStore.getState();
    const activeTool = store.activeTool;

    if (this.activeMeasurement?.locked) {
      this.activeMeasurement = null;
      this.measureStartScreen = null;
      this.measurePrimitive?.setMeasurement(null);
      if (activeTool !== 'measure' && !e.shiftKey) {
        return;
      }
    }

    if (this.activeMeasurement && !this.activeMeasurement.locked) {
      const timeframe = this.callbacks.getTimeframe();
      const endAnchor = this.resolveAnchor({ x, y }, timeframe, true);
      if (endAnchor) {
        this.activeMeasurement = {
          ...this.activeMeasurement,
          anchorB: endAnchor,
          locked: true,
        };
        this.measurePrimitive?.setMeasurement(this.activeMeasurement);
      }
      this.measureStartScreen = null;
      this.setChartPanEnabled(true);
      if (activeTool === 'measure') {
        store.setCursorVariant('crosshair');
      }
      this.updateDraftHint();
      return;
    }

    if (
      activeTool === 'measure' ||
      (e.shiftKey && (activeTool === 'crosshair' || activeTool === 'cursor'))
    ) {
      const timeframe = this.callbacks.getTimeframe();
      const startAnchor = this.resolveAnchor({ x, y }, timeframe, true);
      if (!startAnchor) return;

      e.stopPropagation();
      this.setChartPanEnabled(false);
      this.measureStartScreen = { x, y };
      this.activeMeasurement = {
        anchorA: startAnchor,
        anchorB: startAnchor,
        locked: false,
      };
      this.measurePrimitive?.setMeasurement(this.activeMeasurement);
      this.updateDraftHint();
      return;
    }

    if (activeTool === 'cursor' || activeTool === 'crosshair') {
      if (store.eraserMode) {
        const hit = this.findHit(x, y);
        if (hit) {
          const instrument = this.callbacks.getInstrument();
          const timeframe = this.callbacks.getTimeframe();
          const chartKey = getDrawingChartKey(instrument, timeframe);
          e.stopPropagation();
          store.deleteDrawing(chartKey, hit.drawingId);
          if (!store.stayInDrawingMode) {
            store.setEraserMode(false);
          }
        } else {
          store.setEraserMode(false);
        }
        return;
      }

      const hit = this.findHit(x, y);
      if (!hit) {
        if (store.selectedDrawingId !== null) {
          store.selectDrawing(null);
        }
        return;
      }

      const instrument = this.callbacks.getInstrument();
      const timeframe = this.callbacks.getTimeframe();
      const chartKey = getDrawingChartKey(instrument, timeframe);
      const currentDrawings = store.drawingsByChartKey[chartKey] ?? [];
      const target = currentDrawings.find((d) => d.id === hit.drawingId);
      if (!target) return;

      store.selectDrawing(target.id);

      if (target.locked || store.lockAllDrawings) {
        return;
      }

      const anchor = screenToAnchor(
        { x, y },
        this.chart,
        this.series,
        this.callbacks.getCandles(),
        timeframe,
      );
      if (!anchor) return;

      e.stopPropagation();
      this.setChartPanEnabled(false);

      const snapshot = currentDrawings.map((d) => ({
        ...d,
        anchors: d.anchors.map((a) => ({ ...a })),
        style: { ...d.style },
      }));

      if (hit.handleIndex !== -1) {
        let rectEdgeMap: RectangleEdgeMap | undefined;
        if (target.toolType === 'rectangle') {
          const rectPts = this.primitives.get(target.id)?.getScreenPoints();
          if (rectPts && rectPts.length >= 2) {
            const leftIdx: 0 | 1 = rectPts[0].x <= rectPts[1].x ? 0 : 1;
            const topIdx: 0 | 1 = rectPts[0].y <= rectPts[1].y ? 0 : 1;
            rectEdgeMap = {
              leftIdx,
              rightIdx: leftIdx === 0 ? 1 : 0,
              topIdx,
              bottomIdx: topIdx === 0 ? 1 : 0,
            };
          }
        }
        this.dragMode = {
          kind: 'resize-handle',
          drawingId: target.id,
          handleIndex: hit.handleIndex,
          initialAnchors: target.anchors.map((a) => ({ ...a })),
          rectEdgeMap,
          beforeSnapshot: snapshot,
          moved: false,
        };
      } else {
        this.dragMode = {
          kind: 'move-drawing',
          drawingId: target.id,
          startAnchor: anchor,
          initialAnchors: target.anchors.map((a) => ({ ...a })),
          beforeSnapshot: snapshot,
          moved: false,
        };
      }
      return;
    }

    // Creation mode for drawable tools
    e.stopPropagation();
    const instrument = this.callbacks.getInstrument();
    const timeframe = this.callbacks.getTimeframe();
    const anchor = this.resolveAnchor({ x, y }, timeframe, true);
    if (!anchor) return;

    this.handleCreationPointerDown(activeTool, instrument, timeframe, anchor, { x, y });
  };

  private handleCreationPointerDown(
    toolType: DrawableToolType,
    instrument: string,
    timeframe: Timeframe,
    anchor: DrawingAnchor,
    screenPt: { x: number; y: number },
  ): void {
    const store = useDrawingStore.getState();

    // 1-point tools complete immediately
    if (
      toolType === 'vertical_line' ||
      toolType === 'horizontal_line' ||
      toolType === 'horizontal_ray' ||
      toolType === 'crossline' ||
      toolType === 'text' ||
      toolType === 'arrow_mark_up' ||
      toolType === 'arrow_mark_down'
    ) {
      const created = store.createDrawing({
        instrument,
        timeframe,
        toolType,
        anchors: [anchor],
        ...(toolType === 'text' ? { text: 'Note' } : {}),
        ...(toolType === 'arrow_mark_up'
          ? { style: { color: '#10b981', lineWidth: 1, lineStyle: 'solid' } }
          : toolType === 'arrow_mark_down'
            ? { style: { color: '#ef4444', lineWidth: 1, lineStyle: 'solid' } }
            : {}),
      });
      this.resetToolAfterDraw(store);
      if (toolType === 'text') {
        store.setEditingTextDrawingId(created.id);
      }
      this.updateDraftHint();
      return;
    }

    // Long / Short Position tools: 1-click placement with 1:2 R:R default span
    if (toolType === 'long_position' || toolType === 'short_position') {
      const tfSec = getTimeframeConfig(timeframe).seconds || 3600;
      const topPrice = this.series.coordinateToPrice(24);
      const bottomPrice = this.series.coordinateToPrice(
        Math.max(80, this.container.clientHeight - 48),
      );
      const visibleSpan =
        topPrice !== null && bottomPrice !== null
          ? Math.abs(topPrice - bottomPrice)
          : anchor.price * 0.01;
      const risk = Math.max(visibleSpan * 0.08, anchor.price * 0.0005);
      const reward = risk * 2;
      const endTime = anchor.time + tfSec * 16;

      const isLong = toolType === 'long_position';
      const targetPrice = isLong ? anchor.price + reward : Math.max(0.00001, anchor.price - reward);
      const stopPrice = isLong ? Math.max(0.00001, anchor.price - risk) : anchor.price + risk;

      store.createDrawing({
        instrument,
        timeframe,
        toolType,
        anchors: [
          { time: anchor.time, price: anchor.price },
          { time: endTime, price: targetPrice },
          { time: endTime, price: stopPrice },
        ],
        style: {
          color: '#94a3b8',
          lineWidth: 1,
          fillOpacity: 0.22,
          upColor: isLong ? '#10b981' : '#ef4444',
          downColor: isLong ? '#ef4444' : '#10b981',
        },
      });
      this.resetToolAfterDraw(store);
      this.updateDraftHint();
      return;
    }

    // Freehand brush & highlighter tools
    if (toolType === 'brush' || toolType === 'highlighter') {
      this.lastBrushScreenPt = screenPt;
      this.startDraft(instrument, timeframe, toolType, [anchor], screenPt);
      this.setChartPanEnabled(false);
      return;
    }

    // 2-point tools (and 2-point auto-shaped double_curve)
    if (
      toolType === 'trendline' ||
      toolType === 'ray' ||
      toolType === 'info_line' ||
      toolType === 'extended_line' ||
      toolType === 'trend_angle' ||
      toolType === 'regression_trend' ||
      toolType === 'rectangle' ||
      toolType === 'fib_retracement' ||
      toolType === 'arrow' ||
      toolType === 'arrow_marker' ||
      toolType === 'circle' ||
      toolType === 'ellipse' ||
      toolType === 'double_curve'
    ) {
      if (!this.draftDrawing) {
        this.startDraft(instrument, timeframe, toolType, [anchor, { ...anchor }], screenPt);
        this.setChartPanEnabled(false);
      } else {
        const startAnchor = this.draftDrawing.anchors[0];
        const supportsShiftHoriz =
          toolType === 'trendline' || toolType === 'arrow' || toolType === 'arrow_marker';
        const constrainedEnd =
          supportsShiftHoriz && this.isShiftPressed
            ? { time: anchor.time, price: startAnchor.price }
            : anchor;
        const finalAnchors =
          toolType === 'double_curve'
            ? buildDoubleCurveAnchors(startAnchor, constrainedEnd)
            : [startAnchor, constrainedEnd];
        this.cancelDraft();
        store.createDrawing({
          instrument,
          timeframe,
          toolType,
          anchors: finalAnchors,
        });
        this.resetToolAfterDraw(store);
      }
      return;
    }

    // Multi-point Path & Polyline tools (double-click or Enter to finish)
    if (toolType === 'path' || toolType === 'polyline') {
      if (!this.draftDrawing) {
        this.startDraft(instrument, timeframe, toolType, [anchor, { ...anchor }], screenPt);
        this.setChartPanEnabled(false);
      } else {
        const nextAnchors = this.draftDrawing.anchors.slice();
        nextAnchors[nextAnchors.length - 1] = anchor;
        nextAnchors.push({ ...anchor });
        this.draftDrawing = { ...this.draftDrawing, anchors: nextAnchors };
        this.draftPrimitive?.setState(this.draftDrawing, true);
        this.updateDraftHint();
      }
      return;
    }

    // 3-point tools (fib_extension, rotated_rectangle, triangle, arc, curve, parallel_channel)
    if (
      toolType === 'fib_extension' ||
      toolType === 'rotated_rectangle' ||
      toolType === 'triangle' ||
      toolType === 'arc' ||
      toolType === 'curve' ||
      toolType === 'parallel_channel'
    ) {
      if (!this.draftDrawing) {
        this.startDraft(instrument, timeframe, toolType, [anchor, { ...anchor }], screenPt);
        this.setChartPanEnabled(false);
      } else if (this.draftDrawing.anchors.length === 2) {
        this.draftDrawing = {
          ...this.draftDrawing,
          anchors: [this.draftDrawing.anchors[0], anchor, { ...anchor }],
        };
        this.draftPrimitive?.setState(this.draftDrawing, true);
        this.updateDraftHint();
      } else {
        const finalAnchors = [
          this.draftDrawing.anchors[0],
          this.draftDrawing.anchors[1],
          anchor,
        ];
        this.cancelDraft();
        store.createDrawing({
          instrument,
          timeframe,
          toolType,
          anchors: finalAnchors,
        });
        this.resetToolAfterDraw(store);
      }
    }
  }

  private startDraft(
    instrument: string,
    timeframe: Timeframe,
    toolType: DrawableToolType,
    anchors: DrawingAnchor[],
    screenPt: { x: number; y: number },
  ): void {
    const baseStyle = useDrawingStore.getState().defaultStyle;
    const style =
      toolType === 'highlighter'
        ? { ...baseStyle, color: '#facc15', fillOpacity: 0.35 }
        : toolType === 'brush'
          ? { ...baseStyle, lineWidth: 2 as const }
          : { ...baseStyle };
    const draft: DrawingObject = {
      id: '__draft__',
      instrument,
      timeframe,
      toolType,
      anchors,
      style,
      visible: true,
      locked: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.draftDrawing = draft;
    this.draftStartScreen = screenPt;
    this.draftPrimitive = createDrawingPrimitive(draft, true, this.providers);
    this.series.attachPrimitive(this.draftPrimitive);
    this.updateDraftHint();
  }

  private readonly handleShiftKeyChange = (e: KeyboardEvent): void => {
    if (e.key !== 'Shift' && this.isShiftPressed === e.shiftKey) return;
    this.isShiftPressed = e.shiftKey;
    if (!this.lastPointerPoint) return;

    if (
      this.draftDrawing &&
      (this.draftDrawing.toolType === 'trendline' ||
        this.draftDrawing.toolType === 'arrow' ||
        this.draftDrawing.toolType === 'arrow_marker')
    ) {
      this.applyActiveInteractionMove(this.lastPointerPoint.x, this.lastPointerPoint.y);
    } else if (this.dragMode?.kind === 'resize-handle') {
      this.applyActiveInteractionMove(this.lastPointerPoint.x, this.lastPointerPoint.y);
    }
  };

  private applyActiveInteractionMove(x: number, y: number): boolean {
    const timeframe = this.callbacks.getTimeframe();
    const instrument = this.callbacks.getInstrument();

    if (this.dragMode) {
      const useMagnet = this.dragMode.kind === 'resize-handle';
      const anchor = this.resolveAnchor({ x, y }, timeframe, useMagnet);
      if (!anchor) return true;

      const chartKey = getDrawingChartKey(instrument, timeframe);
      const store = useDrawingStore.getState();

      if (this.dragMode.kind === 'resize-handle') {
        const { drawingId, handleIndex, initialAnchors, rectEdgeMap } = this.dragMode;
        this.dragMode.moved = true;
        store.updateDrawing(
          chartKey,
          drawingId,
          (d) => {
            if (d.toolType === 'rectangle' && rectEdgeMap && initialAnchors) {
              return {
                ...d,
                anchors: applyRectangleHandleDrag(initialAnchors, handleIndex, anchor, rectEdgeMap),
              };
            }
            const nextAnchors = d.anchors.slice();
            if (
              (d.toolType === 'long_position' || d.toolType === 'short_position') &&
              nextAnchors.length === 3
            ) {
              const isLong = d.toolType === 'long_position';
              const entry = nextAnchors[0];
              if (handleIndex === 0) {
                const minP = Math.min(nextAnchors[1].price, nextAnchors[2].price);
                const maxP = Math.max(nextAnchors[1].price, nextAnchors[2].price);
                nextAnchors[0] = {
                  time: Math.min(anchor.time, nextAnchors[1].time - 60),
                  price: Math.max(minP, Math.min(maxP, anchor.price)),
                };
              } else if (handleIndex === 1) {
                const syncedTime = Math.max(entry.time + 60, anchor.time);
                const clampedTp = isLong
                  ? Math.max(entry.price, anchor.price)
                  : Math.min(entry.price, anchor.price);
                nextAnchors[1] = { time: syncedTime, price: clampedTp };
                nextAnchors[2] = { ...nextAnchors[2], time: syncedTime };
              } else if (handleIndex === 2) {
                const syncedTime = Math.max(entry.time + 60, anchor.time);
                const clampedSl = isLong
                  ? Math.min(entry.price, anchor.price)
                  : Math.max(entry.price, anchor.price);
                nextAnchors[2] = { time: syncedTime, price: clampedSl };
                nextAnchors[1] = { ...nextAnchors[1], time: syncedTime };
              } else if (handleIndex === 3) {
                // Middle-right width handle: adjust width only, keep entry/target/stop prices fixed
                const syncedTime = Math.max(entry.time + 60, anchor.time);
                nextAnchors[1] = { ...nextAnchors[1], time: syncedTime };
                nextAnchors[2] = { ...nextAnchors[2], time: syncedTime };
              }
              return { ...d, anchors: nextAnchors };
            }

            if (
              (d.toolType === 'trendline' ||
                d.toolType === 'arrow' ||
                d.toolType === 'arrow_marker') &&
              this.isShiftPressed &&
              nextAnchors.length === 2
            ) {
              const otherIdx = handleIndex === 0 ? 1 : 0;
              nextAnchors[handleIndex] = {
                time: anchor.time,
                price: nextAnchors[otherIdx].price,
              };
              return { ...d, anchors: nextAnchors };
            }

            nextAnchors[handleIndex] = anchor;
            return { ...d, anchors: nextAnchors };
          },
          false,
        );
      } else {
        const { drawingId, startAnchor, initialAnchors } = this.dragMode;
        const deltaTime = anchor.time - startAnchor.time;
        const deltaPrice = anchor.price - startAnchor.price;
        this.dragMode.moved = true;

        store.updateDrawing(
          chartKey,
          drawingId,
          (d) => ({
            ...d,
            anchors: initialAnchors.map((orig) => ({
              time: orig.time + deltaTime,
              price: orig.price + deltaPrice,
            })),
          }),
          false,
        );
      }
      return true;
    }

    if (this.activeMeasurement && !this.activeMeasurement.locked) {
      const anchor = this.resolveAnchor({ x, y }, timeframe, true);
      if (anchor) {
        this.activeMeasurement = { ...this.activeMeasurement, anchorB: anchor };
        this.measurePrimitive?.setMeasurement(this.activeMeasurement);
      }
      return true;
    }

    if (this.draftDrawing && this.draftPrimitive) {
      const draftTool = this.draftDrawing.toolType;
      const isFreehand = draftTool === 'brush' || draftTool === 'highlighter';
      const anchor = this.resolveAnchor({ x, y }, timeframe, !isFreehand);
      if (!anchor) return true;

      if (isFreehand) {
        const lastPt = this.lastBrushScreenPt;
        if (lastPt && Math.hypot(x - lastPt.x, y - lastPt.y) < 4) {
          return true;
        }
        this.lastBrushScreenPt = { x, y };
        const nextAnchors = [...this.draftDrawing.anchors, anchor];
        this.draftDrawing = { ...this.draftDrawing, anchors: nextAnchors };
        this.draftPrimitive.setState(this.draftDrawing, true);
        return true;
      }

      const nextAnchors =
        draftTool === 'double_curve'
          ? buildDoubleCurveAnchors(this.draftDrawing.anchors[0], anchor)
          : this.draftDrawing.anchors.slice();
      if (draftTool !== 'double_curve') {
        const supportsShiftHoriz =
          draftTool === 'trendline' || draftTool === 'arrow' || draftTool === 'arrow_marker';
        if (supportsShiftHoriz && this.isShiftPressed) {
          const prevIdx = Math.max(0, nextAnchors.length - 2);
          nextAnchors[nextAnchors.length - 1] = {
            time: anchor.time,
            price: this.draftDrawing.anchors[prevIdx].price,
          };
        } else {
          nextAnchors[nextAnchors.length - 1] = anchor;
        }
      }

      this.draftDrawing = { ...this.draftDrawing, anchors: nextAnchors };
      this.draftPrimitive.setState(this.draftDrawing, true);
      return true;
    }

    return false;
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    this.isShiftPressed = e.shiftKey;
    const { x, y } = this.getLocalPoint(e);
    this.lastPointerPoint = { x, y };
    if (useReplayStore.getState().selecting) {
      this.setHoveredDrawing(null);
      return;
    }
    const instrument = this.callbacks.getInstrument();
    const timeframe = this.callbacks.getTimeframe();

    if (this.applyActiveInteractionMove(x, y)) {
      return;
    }

    // Hover cursor & primitive hover overlay feedback
    const activeTool = useDrawingStore.getState().activeTool;
    if (this.activeMeasurement && !this.activeMeasurement.locked) {
      this.callbacks.onDraftHintChange?.(
        'Measure: Click end point or release drag (Esc to cancel)',
      );
      return;
    }

    if (activeTool === 'measure') {
      this.callbacks.onDraftHintChange?.(
        'Measure: Click start point on chart (Esc to cancel)',
      );
      return;
    }

    if (activeTool !== 'cursor' && activeTool !== 'crosshair') {
      this.setHoveredDrawing(null);
      this.container.style.cursor = this.isInsidePlotArea(x, y) ? 'crosshair' : 'default';
      return;
    }

    if (!this.isInsidePlotArea(x, y)) {
      this.setHoveredDrawing(null);
      this.container.style.cursor = 'default';
      return;
    }

    const hit = this.findHit(x, y);
    this.setHoveredDrawing(hit?.drawingId ?? null);

    if (!hit) {
      this.container.style.cursor = activeTool === 'crosshair' ? 'crosshair' : 'default';
      return;
    }

    const chartKey = getDrawingChartKey(instrument, timeframe);
    const target = (useDrawingStore.getState().drawingsByChartKey[chartKey] ?? []).find(
      (d) => d.id === hit.drawingId,
    );

    if (hit.handleIndex !== -1) {
      if (target?.toolType === 'rectangle') {
        if (hit.handleIndex === 0 || hit.handleIndex === 2) {
          this.container.style.cursor = 'nwse-resize';
        } else if (hit.handleIndex === 1 || hit.handleIndex === 3) {
          this.container.style.cursor = 'nesw-resize';
        } else if (hit.handleIndex === 4 || hit.handleIndex === 6) {
          this.container.style.cursor = 'ns-resize';
        } else {
          this.container.style.cursor = 'ew-resize';
        }
        return;
      }
      const isPos =
        target?.toolType === 'long_position' || target?.toolType === 'short_position';
      this.container.style.cursor = isPos && hit.handleIndex === 3 ? 'ew-resize' : 'grab';
      return;
    }
    const store = useDrawingStore.getState();
    this.container.style.cursor =
      target?.locked || store.lockAllDrawings ? 'not-allowed' : 'pointer';
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    this.isShiftPressed = e.shiftKey;
    if (this.dragMode) {
      if (this.dragMode.moved) {
        const chartKey = getDrawingChartKey(
          this.callbacks.getInstrument(),
          this.callbacks.getTimeframe(),
        );
        useDrawingStore.getState().pushUndoSnapshot(chartKey, this.dragMode.beforeSnapshot);
      }
      this.dragMode = null;
      this.setChartPanEnabled(true);
      return;
    }

    if (this.activeMeasurement && !this.activeMeasurement.locked) {
      const { x, y } = this.getLocalPoint(e);
      const startPt = this.measureStartScreen;
      const dist = startPt ? Math.hypot(x - startPt.x, y - startPt.y) : 0;
      if (dist > 8) {
        const timeframe = this.callbacks.getTimeframe();
        const endAnchor = this.resolveAnchor({ x, y }, timeframe, true);
        if (endAnchor) {
          this.activeMeasurement = {
            ...this.activeMeasurement,
            anchorB: endAnchor,
            locked: true,
          };
          this.measurePrimitive?.setMeasurement(this.activeMeasurement);
        }
        this.measureStartScreen = null;
        this.setChartPanEnabled(true);
        if (useDrawingStore.getState().activeTool === 'measure') {
          useDrawingStore.getState().setCursorVariant('crosshair');
        }
        this.updateDraftHint();
      }
      return;
    }

    // Commit freehand brush / highlighter stroke on release
    if (
      this.draftDrawing &&
      (this.draftDrawing.toolType === 'brush' || this.draftDrawing.toolType === 'highlighter')
    ) {
      const draft = this.draftDrawing;
      this.cancelDraft();
      useDrawingStore.getState().createDrawing({
        instrument: draft.instrument,
        timeframe: draft.timeframe,
        toolType: draft.toolType,
        anchors: draft.anchors,
        style: draft.style,
      });
      if (draft.toolType !== 'brush') {
        this.resetToolAfterDraw();
      }
      return;
    }

    // Support press-and-drag creation for 2-point tools
    if (
      this.draftDrawing &&
      this.draftStartScreen &&
      this.draftDrawing.toolType !== 'fib_extension' &&
      this.draftDrawing.toolType !== 'rotated_rectangle' &&
      this.draftDrawing.toolType !== 'triangle' &&
      this.draftDrawing.toolType !== 'arc' &&
      this.draftDrawing.toolType !== 'curve' &&
      this.draftDrawing.toolType !== 'parallel_channel' &&
      this.draftDrawing.toolType !== 'path' &&
      this.draftDrawing.toolType !== 'polyline'
    ) {
      const { x, y } = this.getLocalPoint(e);
      const dist = Math.hypot(x - this.draftStartScreen.x, y - this.draftStartScreen.y);
      if (dist > 8) {
        const instrument = this.callbacks.getInstrument();
        const timeframe = this.callbacks.getTimeframe();
        const rawEndAnchor = this.resolveAnchor({ x, y }, timeframe, true);
        if (rawEndAnchor) {
          const toolType = this.draftDrawing.toolType;
          const startAnchor = this.draftDrawing.anchors[0];
          const supportsShiftHoriz =
            toolType === 'trendline' || toolType === 'arrow' || toolType === 'arrow_marker';
          const endAnchor =
            supportsShiftHoriz && this.isShiftPressed
              ? { time: rawEndAnchor.time, price: startAnchor.price }
              : rawEndAnchor;
          const anchors =
            toolType === 'double_curve'
              ? buildDoubleCurveAnchors(startAnchor, endAnchor)
              : [startAnchor, endAnchor];
          this.cancelDraft();
          useDrawingStore.getState().createDrawing({
            instrument,
            timeframe,
            toolType,
            anchors,
          });
          this.resetToolAfterDraw();
        }
      }
    }
  };

  private readonly handleDoubleClick = (e: MouseEvent): void => {
    if (useReplayStore.getState().selecting) return;
    if ((e.target as HTMLElement | null)?.closest('[data-chart-ui="true"]')) {
      return;
    }
    if (this.draftDrawing?.toolType === 'path' || this.draftDrawing?.toolType === 'polyline') {
      e.preventDefault();
      e.stopPropagation();
      this.commitDraft();
      return;
    }
    const { x, y } = this.getLocalPoint(e);
    if (!this.isInsidePlotArea(x, y)) return;

    const hit = this.findHit(x, y);
    if (!hit) return;

    const chartKey = getDrawingChartKey(
      this.callbacks.getInstrument(),
      this.callbacks.getTimeframe(),
    );
    const store = useDrawingStore.getState();
    const target = (store.drawingsByChartKey[chartKey] ?? []).find(
      (d) => d.id === hit.drawingId,
    );
    if (target?.toolType === 'text' && !target.locked && !store.lockAllDrawings) {
      store.selectDrawing(target.id);
      store.setEditingTextDrawingId(target.id);
    }
  };

  private setHoveredDrawing(nextId: string | null): void {
    if (this.hoveredDrawingId === nextId) return;
    if (this.hoveredDrawingId) {
      this.primitives.get(this.hoveredDrawingId)?.setHovered(false);
    }
    this.hoveredDrawingId = nextId;
    if (nextId) {
      this.primitives.get(nextId)?.setHovered(true);
    }
  }

  private updateDraftHint(): void {
    const activeTool = useDrawingStore.getState().activeTool;
    if (this.draftDrawing) {
      if (
        this.draftDrawing.toolType === 'fib_extension' ||
        this.draftDrawing.toolType === 'rotated_rectangle' ||
        this.draftDrawing.toolType === 'triangle' ||
        this.draftDrawing.toolType === 'arc' ||
        this.draftDrawing.toolType === 'curve' ||
        this.draftDrawing.toolType === 'parallel_channel'
      ) {
        const step = this.draftDrawing.anchors.length === 2 ? '2 of 3' : '3 of 3';
        this.callbacks.onDraftHintChange?.(
          `Click point ${step} (Esc to cancel)`,
        );
      } else if (
        this.draftDrawing.toolType === 'path' ||
        this.draftDrawing.toolType === 'polyline'
      ) {
        this.callbacks.onDraftHintChange?.(
          `Click vertices · Double-click or Enter to finish (Esc to cancel)`,
        );
      } else if (
        this.draftDrawing.toolType === 'brush' ||
        this.draftDrawing.toolType === 'highlighter'
      ) {
        this.callbacks.onDraftHintChange?.(`Drag to draw freehand · Release to finish`);
      } else if (
        this.draftDrawing.toolType === 'trendline' ||
        this.draftDrawing.toolType === 'arrow' ||
        this.draftDrawing.toolType === 'arrow_marker'
      ) {
        this.callbacks.onDraftHintChange?.(
          `Release or click endpoint · Hold Shift for horizontal line (Esc to cancel)`,
        );
      } else {
        this.callbacks.onDraftHintChange?.(
          `Release or click endpoint to place drawing (Esc to cancel)`,
        );
      }
      return;
    }

    if (this.activeMeasurement && !this.activeMeasurement.locked) {
      this.callbacks.onDraftHintChange?.(
        'Measure: Click end point or release drag (Esc to cancel)',
      );
      return;
    }

    if (activeTool === 'measure') {
      this.callbacks.onDraftHintChange?.(
        'Measure: Click start point on chart (Esc to cancel)',
      );
      return;
    }

    if (activeTool === 'brush') {
      this.callbacks.onDraftHintChange?.(
        'Pencil: Drag on chart to draw freehand (Esc to exit)',
      );
      return;
    }

    if (activeTool !== 'cursor' && activeTool !== 'crosshair') {
      this.callbacks.onDraftHintChange?.(
        `Drawing tool active: Click on chart to place (Esc to cancel)`,
      );
      return;
    }

    this.callbacks.onDraftHintChange?.(null);
  }
}
