import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba } from './coordinateUtils';

export function strokeArrowHead(
  context: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  lineWidth: number,
): void {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const headLen = Math.max(9, lineWidth * 3.5 + 5);
  const spread = Math.PI / 6;

  context.beginPath();
  context.moveTo(
    toX - headLen * Math.cos(angle - spread),
    toY - headLen * Math.sin(angle - spread),
  );
  context.lineTo(toX, toY);
  context.lineTo(
    toX - headLen * Math.cos(angle + spread),
    toY - headLen * Math.sin(angle + spread),
  );
  context.stroke();
}

export class ArrowPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2) return null;
    const [p1, p2] = this.screenPoints;
    const isMarker = this.drawing.toolType === 'arrow_marker';
    const { color, lineWidth, lineStyle, fillColor, fillOpacity } = this.drawing.style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          context.lineCap = 'round';
          context.lineJoin = 'round';
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          if (!isMarker) {
            context.beginPath();
            context.moveTo(p1.x, p1.y);
            context.lineTo(p2.x, p2.y);
            context.stroke();

            context.setLineDash([]);
            strokeArrowHead(context, p1.x, p1.y, p2.x, p2.y, lineWidth);
          } else {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy);
            if (len >= 2) {
              const ux = dx / len;
              const uy = dy / len;
              const nx = -uy;
              const ny = ux;

              const headLen = Math.min(len * 0.45, Math.max(16, lineWidth * 4 + 14));
              const tailHalf = Math.max(2.5, lineWidth * 1.2 + 1.5);
              const neckHalf = tailHalf + 2.5;
              const wingHalf = neckHalf + Math.max(6, headLen * 0.42);
              const shoulderX = p2.x - ux * headLen;
              const shoulderY = p2.y - uy * headLen;

              context.beginPath();
              context.moveTo(p1.x + nx * tailHalf, p1.y + ny * tailHalf);
              context.lineTo(shoulderX + nx * neckHalf, shoulderY + ny * neckHalf);
              context.lineTo(shoulderX + nx * wingHalf, shoulderY + ny * wingHalf);
              context.lineTo(p2.x, p2.y);
              context.lineTo(shoulderX - nx * wingHalf, shoulderY - ny * wingHalf);
              context.lineTo(shoulderX - nx * neckHalf, shoulderY - ny * neckHalf);
              context.lineTo(p1.x - nx * tailHalf, p1.y - ny * tailHalf);
              context.closePath();

              context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity ?? 0.25);
              context.fill();
              context.stroke();
            }
          }

          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
