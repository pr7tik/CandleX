import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba } from './coordinateUtils';

export class CircleEllipsePrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2) return null;
    const [p1, p2] = this.screenPoints;
    const isCircle = this.drawing.toolType === 'circle';
    const { color, lineWidth, lineStyle, fillColor, fillOpacity } = this.drawing.style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity ?? 0.14);
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          context.beginPath();
          if (isCircle) {
            const radius = Math.max(2, Math.hypot(p2.x - p1.x, p2.y - p1.y));
            context.arc(p1.x, p1.y, radius, 0, Math.PI * 2);
          } else {
            const cx = (p1.x + p2.x) / 2;
            const cy = (p1.y + p2.y) / 2;
            const rx = Math.max(2, Math.abs(p2.x - p1.x) / 2);
            const ry = Math.max(2, Math.abs(p2.y - p1.y) / 2);
            context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          }
          context.fill();
          context.stroke();
          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
