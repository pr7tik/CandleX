import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { hexToRgba } from './coordinateUtils';

export class TextAnnotationPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 1) return null;
    const p1 = this.screenPoints[0];
    const { color, fontSize = 12, lineWidth } = this.drawing.style;
    const rawText = this.drawing.text?.trim() || 'Annotation';
    const lines = rawText.split('\n');

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.font = `500 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;

          const lineHeight = fontSize * 1.35;
          const paddingX = 8;
          const paddingY = 5;
          const textWidth = Math.max(...lines.map((l) => context.measureText(l).width), 24);
          const boxWidth = textWidth + paddingX * 2;
          const boxHeight = lines.length * lineHeight + paddingY * 2;
          const boxTop = p1.y - boxHeight / 2;

          context.fillStyle = 'rgba(15, 19, 28, 0.85)';
          context.strokeStyle = this.isSelected ? color : hexToRgba(color, 0.55);
          context.lineWidth = this.isSelected ? Math.max(1.5, lineWidth) : 1;

          context.beginPath();
          context.roundRect(p1.x, boxTop, boxWidth, boxHeight, 4);
          context.fill();
          context.stroke();

          context.fillStyle = color;
          context.textBaseline = 'top';
          lines.forEach((line, idx) => {
            context.fillText(line, p1.x + paddingX, boxTop + paddingY + idx * lineHeight);
          });

          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
