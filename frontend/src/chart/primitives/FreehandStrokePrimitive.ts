import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba } from './coordinateUtils';

export class FreehandStrokePrimitive extends BaseDrawingPrimitive {
  protected override drawSelectionHandles(target: CanvasRenderingTarget2D): void {
    if (!this.isSelected || this.screenPoints.length === 0) return;
    const first = this.screenPoints[0];
    const last = this.screenPoints[this.screenPoints.length - 1];
    const endpoints = first === last ? [first] : [first, last];
    const locked = this.drawing.locked;
    const accent = this.drawing.style.color;

    target.useMediaCoordinateSpace(({ context }) => {
      context.save();
      context.setLineDash([]);
      for (const pt of endpoints) {
        context.beginPath();
        context.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        context.fillStyle = locked ? '#475569' : '#ffffff';
        context.fill();
        context.lineWidth = 1.5;
        context.strokeStyle = accent;
        context.stroke();
      }
      context.restore();
    });
  }

  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length === 0) return null;
    const pts = this.screenPoints;
    const isHighlighter = this.drawing.toolType === 'highlighter';
    const { color, lineWidth, lineStyle, fillOpacity } = this.drawing.style;

    const strokeWidth = isHighlighter ? Math.max(12, lineWidth * 5) : Math.max(1, lineWidth);
    const strokeStyle = isHighlighter
      ? hexToRgba(color, Math.min(0.85, Math.max(0.12, fillOpacity ?? 0.32)))
      : color;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.strokeStyle = strokeStyle;
          context.fillStyle = strokeStyle;
          context.lineWidth = strokeWidth;
          context.lineCap = 'round';
          context.lineJoin = 'round';
          applyCanvasLineStyle(context, isHighlighter ? 'solid' : lineStyle, strokeWidth);

          if (pts.length === 1) {
            context.beginPath();
            context.arc(pts[0].x, pts[0].y, strokeWidth / 2, 0, Math.PI * 2);
            context.fill();
          } else {
            context.beginPath();
            context.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length - 1; i += 1) {
              const midX = (pts[i].x + pts[i + 1].x) / 2;
              const midY = (pts[i].y + pts[i + 1].y) / 2;
              context.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
            }
            const last = pts[pts.length - 1];
            context.lineTo(last.x, last.y);
            context.stroke();
          }

          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
