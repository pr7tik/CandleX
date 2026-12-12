import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba, type ScreenPoint } from './coordinateUtils';

/** Computes the 4 corners of a rotated rectangle from 3 anchor points [p0, p1, p2]. */
export function computeRotatedRectCorners(
  p0: ScreenPoint,
  p1: ScreenPoint,
  p2: ScreenPoint,
): ScreenPoint[] {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    return [p0, p1, p2, { x: p0.x + (p2.x - p1.x), y: p0.y + (p2.y - p1.y) }];
  }
  const nx = -dy / len;
  const ny = dx / len;
  const height = (p2.x - p0.x) * nx + (p2.y - p0.y) * ny;
  return [
    p0,
    p1,
    { x: p1.x + nx * height, y: p1.y + ny * height },
    { x: p0.x + nx * height, y: p0.y + ny * height },
  ];
}

/**
 * Computes quadratic Bezier control point so the curve passes through `mid` at t = 0.5.
 */
export function quadraticControlThroughMid(
  p0: ScreenPoint,
  p1: ScreenPoint,
  mid: ScreenPoint,
): ScreenPoint {
  return {
    x: 2 * mid.x - 0.5 * (p0.x + p1.x),
    y: 2 * mid.y - 0.5 * (p0.y + p1.y),
  };
}

export class ShapeAndCurvePrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    const pts = this.screenPoints;
    if (pts.length === 0) return null;

    const { toolType, style } = this.drawing;
    const { color, lineWidth, lineStyle, fillColor, fillOpacity = 0.14 } = style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          context.lineCap = 'round';
          context.lineJoin = 'round';
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          if (toolType === 'arrow_mark_up' || toolType === 'arrow_mark_down') {
            const p = pts[0];
            const isUp = toolType === 'arrow_mark_up';
            const dir = isUp ? -1 : 1;
            context.setLineDash([]);
            context.fillStyle = color;
            context.beginPath();
            context.moveTo(p.x, p.y);
            context.lineTo(p.x - 8, p.y - dir * 9);
            context.lineTo(p.x - 3.2, p.y - dir * 9);
            context.lineTo(p.x - 3.2, p.y - dir * 18);
            context.lineTo(p.x + 3.2, p.y - dir * 18);
            context.lineTo(p.x + 3.2, p.y - dir * 9);
            context.lineTo(p.x + 8, p.y - dir * 9);
            context.closePath();
            context.fill();
            context.stroke();
          } else if (toolType === 'rotated_rectangle' && pts.length >= 2) {
            const p2 = pts[2] ?? pts[1];
            const corners = computeRotatedRectCorners(pts[0], pts[1], p2);
            context.beginPath();
            context.moveTo(corners[0].x, corners[0].y);
            for (let i = 1; i < corners.length; i += 1) {
              context.lineTo(corners[i].x, corners[i].y);
            }
            context.closePath();
            context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity);
            context.fill();
            context.stroke();
          } else if (toolType === 'triangle' && pts.length >= 2) {
            context.beginPath();
            context.moveTo(pts[0].x, pts[0].y);
            context.lineTo(pts[1].x, pts[1].y);
            if (pts.length >= 3) {
              context.lineTo(pts[2].x, pts[2].y);
              context.closePath();
              context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity);
              context.fill();
            }
            context.stroke();
          } else if (toolType === 'polyline' && pts.length >= 2) {
            context.beginPath();
            context.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i += 1) {
              context.lineTo(pts[i].x, pts[i].y);
            }
            context.stroke();
          } else if ((toolType === 'arc' || toolType === 'curve') && pts.length >= 2) {
            const p0 = pts[0];
            const p1 = pts[1];
            const mid = pts[2] ?? { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
            const ctrl = quadraticControlThroughMid(p0, p1, mid);
            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.quadraticCurveTo(ctrl.x, ctrl.y, p1.x, p1.y);
            context.stroke();
          } else if (toolType === 'double_curve' && pts.length >= 2) {
            const p0 = pts[0];
            const p3 = pts[pts.length - 1];
            const c1 = pts.length >= 4 ? pts[1] : p0;
            const c2 = pts.length >= 4 ? pts[2] : p3;
            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, p3.x, p3.y);
            context.stroke();
          }

          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
