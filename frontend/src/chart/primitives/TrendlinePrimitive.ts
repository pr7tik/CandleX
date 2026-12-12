import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle } from './coordinateUtils';

export class TrendlinePrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2) return null;
    const [p1, p2] = this.screenPoints;
    const { color, lineWidth, lineStyle } = this.drawing.style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          context.lineCap = 'round';
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          context.beginPath();
          context.moveTo(p1.x, p1.y);
          context.lineTo(p2.x, p2.y);
          context.stroke();
          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
