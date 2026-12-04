import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer, ISeriesPrimitiveAxisView } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle } from './coordinateUtils';

class VerticalTimeAxisView implements ISeriesPrimitiveAxisView {
  constructor(private readonly primitive: VerticalLinePrimitive) {}

  coordinate(): number {
    return this.primitive.getLineX() ?? -10000;
  }

  text(): string {
    return this.primitive.getFormattedTime();
  }

  textColor(): string {
    return '#ffffff';
  }

  backColor(): string {
    return this.primitive.getColor();
  }

  visible(): boolean {
    return this.primitive.isAxisViewVisible();
  }
}

export class VerticalLinePrimitive extends BaseDrawingPrimitive {
  private readonly axisView = new VerticalTimeAxisView(this);
  private readonly axisViews: readonly ISeriesPrimitiveAxisView[] = [this.axisView];

  getLineX(): number | null {
    return this.screenPoints[0]?.x ?? null;
  }

  getFormattedTime(): string {
    const t = this.drawing.anchors[0]?.time;
    if (t === undefined) return '';
    const d = new Date(t * 1000);
    const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const day = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${day} ${month} ${hh}:${mm}`;
  }

  getColor(): string {
    return this.drawing.style.color;
  }

  isAxisViewVisible(): boolean {
    return this.isRenderable() && this.screenPoints.length >= 1;
  }

  override timeAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return this.isAxisViewVisible() ? this.axisViews : [];
  }

  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 1) return null;
    const p1 = this.screenPoints[0];
    const { color, lineWidth, lineStyle } = this.drawing.style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          context.save();
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          context.beginPath();
          context.moveTo(p1.x, 0);
          context.lineTo(p1.x, mediaSize.height);
          context.stroke();
          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
