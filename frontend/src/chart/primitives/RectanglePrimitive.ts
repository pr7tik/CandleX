import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba } from './coordinateUtils';

export class RectanglePrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2) return null;
    const [p1, p2] = this.screenPoints;
    const { color, lineWidth, lineStyle, fillColor, fillOpacity } = this.drawing.style;

    const left = Math.min(p1.x, p2.x);
    const top = Math.min(p1.y, p2.y);
    const width = Math.abs(p2.x - p1.x);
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
