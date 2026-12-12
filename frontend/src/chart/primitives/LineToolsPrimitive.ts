import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba, type ScreenPoint } from './coordinateUtils';

/** Extends a line from p0 through p1 across the media bounding box (even when p0 is far off-screen across timeframes). */
function extendRayToEdge(
  p0: ScreenPoint,
  p1: ScreenPoint,
  width: number,
  height: number,
): ScreenPoint {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const hypot = Math.hypot(dx, dy);
  if (hypot < 1e-6) return p1;

  const distFromViewport = Math.max(
    Math.abs(p0.x),
    Math.abs(p0.x - width),
    Math.abs(p0.y),
    Math.abs(p0.y - height),
  );
  const scale = (distFromViewport + Math.max(width, height, 2000) * 2) / hypot;
  return { x: p0.x + dx * scale, y: p0.y + dy * scale };
}

export class LineToolsPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    const pts = this.screenPoints;
    if (pts.length === 0) return null;

    const { toolType, anchors, style } = this.drawing;
    const { color, lineWidth, lineStyle, fillColor, fillOpacity = 0.14 } = style;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          const width = mediaSize.width;
          const height = mediaSize.height;
          context.save();
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          context.lineCap = 'round';
          context.lineJoin = 'round';
          applyCanvasLineStyle(context, lineStyle, lineWidth);

          if (toolType === 'horizontal_line') {
            const y = pts[0].y;
            context.beginPath();
            context.moveTo(0, y);
            context.lineTo(width, y);
            context.stroke();
          } else if (toolType === 'horizontal_ray') {
            const p = pts[0];
            if (p.x <= width) {
              context.beginPath();
              context.moveTo(Math.max(-2000, p.x), p.y);
              context.lineTo(width, p.y);
              context.stroke();
            }
          } else if (toolType === 'crossline') {
            const p = pts[0];
            context.beginPath();
            context.moveTo(0, p.y);
            context.lineTo(width, p.y);
            context.moveTo(p.x, 0);
            context.lineTo(p.x, height);
            context.stroke();
          } else if (toolType === 'ray' && pts.length >= 2) {
            const end = extendRayToEdge(pts[0], pts[1], width, height);
            context.beginPath();
            context.moveTo(pts[0].x, pts[0].y);
            context.lineTo(end.x, end.y);
            context.stroke();
          } else if (toolType === 'extended_line' && pts.length >= 2) {
            const endFwd = extendRayToEdge(pts[0], pts[1], width, height);
            const endBack = extendRayToEdge(pts[1], pts[0], width, height);
            context.beginPath();
            context.moveTo(endBack.x, endBack.y);
            context.lineTo(endFwd.x, endFwd.y);
            context.stroke();
          } else if (toolType === 'info_line' && pts.length >= 2) {
            const [p0, p1] = pts;
            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.lineTo(p1.x, p1.y);
            context.stroke();

            if (anchors.length >= 2) {
              const dp = anchors[1].price - anchors[0].price;
              const pct = anchors[0].price !== 0 ? (dp / anchors[0].price) * 100 : 0;
              const angleDeg = (-Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
              const label = `${dp >= 0 ? '+' : ''}${dp.toFixed(2)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${angleDeg.toFixed(1)}°`;
              context.setLineDash([]);
              context.font = '500 11px Inter, sans-serif';
              const tw = context.measureText(label).width;
              const bx = Math.min(width - tw - 16, Math.max(8, (p0.x + p1.x) / 2 - tw / 2 - 6));
              const by = Math.min(height - 24, Math.max(8, (p0.y + p1.y) / 2 + 10));
              context.fillStyle = 'rgba(15, 23, 42, 0.9)';
              context.strokeStyle = color;
              context.lineWidth = 1;
              context.beginPath();
              context.roundRect(bx, by, tw + 12, 20, 4);
              context.fill();
              context.stroke();
              context.fillStyle = '#f8fafc';
              context.fillText(label, bx + 6, by + 13.5);
            }
          } else if (toolType === 'trend_angle' && pts.length >= 2) {
            const [p0, p1] = pts;
            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.lineTo(p1.x, p1.y);
            context.stroke();

            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const dist = Math.hypot(dx, dy);
            const refLen = Math.max(40, Math.min(90, dist));
            const dirX = dx >= 0 ? 1 : -1;

            context.save();
            context.setLineDash([4, 4]);
            context.strokeStyle = hexToRgba(color, 0.55);
            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.lineTo(p0.x + dirX * refLen, p0.y);
            context.stroke();

            const arcR = Math.min(34, dist * 0.6);
            if (arcR > 6) {
              const startAng = dx >= 0 ? 0 : Math.PI;
              const endAng = Math.atan2(dy, dx);
              context.setLineDash([]);
              context.beginPath();
              context.arc(p0.x, p0.y, arcR, startAng, endAng, dy < 0 === (dx >= 0));
              context.stroke();
            }

            const angleDeg = (-Math.atan2(dy, dx) * 180) / Math.PI;
            context.font = '600 11px Inter, sans-serif';
            context.fillStyle = color;
            context.fillText(
              `${angleDeg.toFixed(1)}°`,
              p0.x + dirX * (arcR + 8),
              p0.y + (dy < 0 ? -6 : 14),
            );
            context.restore();
          } else if (toolType === 'parallel_channel' && pts.length >= 2) {
            const [p0, p1] = pts;
            const p2 = pts[2] ?? p1;
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const offsetY = p2.y - (p0.y + (dx !== 0 ? ((p2.x - p0.x) / dx) * dy : 0));
            const q0 = { x: p0.x, y: p0.y + offsetY };
            const q1 = { x: p1.x, y: p1.y + offsetY };

            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.lineTo(p1.x, p1.y);
            context.lineTo(q1.x, q1.y);
            context.lineTo(q0.x, q0.y);
            context.closePath();
            context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity);
            context.fill();

            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.lineTo(p1.x, p1.y);
            context.moveTo(q0.x, q0.y);
            context.lineTo(q1.x, q1.y);
            context.stroke();

            context.setLineDash([4, 4]);
            context.beginPath();
            context.moveTo(p0.x, p0.y + offsetY / 2);
            context.lineTo(p1.x, p1.y + offsetY / 2);
            context.stroke();
          } else if (toolType === 'regression_trend' && pts.length >= 2) {
            const [p0, p1] = pts;
            const band = Math.max(18, Math.abs(p1.y - p0.y) * 0.25 + 16);
            const u0 = { x: p0.x, y: p0.y - band };
            const u1 = { x: p1.x, y: p1.y - band };
            const l0 = { x: p0.x, y: p0.y + band };
            const l1 = { x: p1.x, y: p1.y + band };

            context.beginPath();
            context.moveTo(u0.x, u0.y);
            context.lineTo(u1.x, u1.y);
            context.lineTo(l1.x, l1.y);
            context.lineTo(l0.x, l0.y);
            context.closePath();
            context.fillStyle = hexToRgba(fillColor ?? color, fillOpacity);
            context.fill();

            context.beginPath();
            context.moveTo(u0.x, u0.y);
            context.lineTo(u1.x, u1.y);
            context.moveTo(l0.x, l0.y);
            context.lineTo(l1.x, l1.y);
            context.stroke();

            context.setLineDash([4, 4]);
            context.beginPath();
            context.moveTo(p0.x, p0.y);
            context.lineTo(p1.x, p1.y);
            context.stroke();
          }

          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
