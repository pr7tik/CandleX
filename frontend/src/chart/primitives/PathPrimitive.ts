import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { strokeArrowHead } from './ArrowPrimitive';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle } from './coordinateUtils';

export class PathPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2) return null;
    const pts = this.screenPoints;
    const { color, lineWidth, lineStyle } = this.drawing.style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          context.lineCap = 'round';
          context.lineJoin = 'round';
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          context.beginPath();
          context.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i += 1) {
            context.lineTo(pts[i].x, pts[i].y);
          }
          context.stroke();

          context.setLineDash([]);
          const prev = pts[pts.length - 2];
          const tip = pts[pts.length - 1];
          if (Math.hypot(tip.x - prev.x, tip.y - prev.y) >= 2) {
            strokeArrowHead(context, prev.x, prev.y, tip.x, tip.y, lineWidth);
          }
          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
