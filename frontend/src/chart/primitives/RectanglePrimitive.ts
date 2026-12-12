import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import {
  applyCanvasLineStyle,
  getRectangleHandleScreenPoints,
  hexToRgba,
  type ScreenPoint,
} from './coordinateUtils';

export class RectanglePrimitive extends BaseDrawingPrimitive {
  override getHandleScreenPoints(): readonly ScreenPoint[] {
    if (this.screenPoints.length < 2) return this.screenPoints;
    return getRectangleHandleScreenPoints(this.screenPoints[0], this.screenPoints[1]);
  }

  protected override drawSelectionHandles(target: CanvasRenderingTarget2D): void {
    if (!this.isSelected) return;
    const handles = this.getHandleScreenPoints();
    if (handles.length < 8) {
      super.drawSelectionHandles(target);
      return;
    }

    const locked = this.isDrawingLocked();
    const accent = this.drawing.style.color;
    const fillColor = locked ? '#475569' : '#0b0b0d';

    target.useMediaCoordinateSpace(({ context }) => {
      context.save();
      context.setLineDash([]);
      context.lineWidth = 1.75;
      context.strokeStyle = accent;
      context.fillStyle = fillColor;

      // 0..3: Corner circular handles
      for (let i = 0; i < 4; i += 1) {
        const pt = handles[i];
        context.beginPath();
        context.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        context.fill();
        context.stroke();
      }

      // 4..7: Edge midpoint rounded-square handles
      const half = 4;
      for (let i = 4; i < 8; i += 1) {
        const pt = handles[i];
        context.beginPath();
        if (typeof context.roundRect === 'function') {
          context.roundRect(pt.x - half, pt.y - half, half * 2, half * 2, 2);
        } else {
          context.rect(pt.x - half, pt.y - half, half * 2, half * 2);
        }
        context.fill();
        context.stroke();
      }

      context.restore();
    });
  }

  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2) return null;
    const [p1, p2] = this.screenPoints;
    const { color, lineWidth, lineStyle, fillColor, fillOpacity } = this.drawing.style;

    const left = Math.min(p1.x, p2.x);
    const top = Math.min(p1.y, p2.y);
    const width = Math.max(2, Math.abs(p2.x - p1.x));
    const height = Math.abs(p2.y - p1.y);

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity ?? 0.14);
          context.fillRect(left, top, width, height);

          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          applyCanvasLineStyle(context, lineStyle, lineWidth);
          context.strokeRect(left, top, width, height);
          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
