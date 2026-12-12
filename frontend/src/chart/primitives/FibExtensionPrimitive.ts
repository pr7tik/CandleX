import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { DEFAULT_FIB_EXTENSION_LEVELS } from '@candlex/shared';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba } from './coordinateUtils';

export class FibExtensionPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2 || this.drawing.anchors.length < 2 || !this.series) {
      return null;
    }

    const { color, lineWidth, lineStyle, fillOpacity } = this.drawing.style;
    const pts = this.screenPoints;
    const anchors = this.drawing.anchors;
    const series = this.series;

    // 2-point draft preview before placing anchor 3
    if (pts.length === 2 || anchors.length === 2) {
      return {
        draw: (target: CanvasRenderingTarget2D) => {
          target.useMediaCoordinateSpace(({ context }) => {
            context.save();
            context.strokeStyle = color;
            context.lineWidth = lineWidth;
            context.setLineDash([5, 4]);
            context.beginPath();
            context.moveTo(pts[0].x, pts[0].y);
            context.lineTo(pts[1].x, pts[1].y);
            context.stroke();
            context.restore();
          });
          this.drawSelectionHandles(target);
        },
      };
    }

    const [p1, p2, p3] = pts;
    const impulse = anchors[1].price - anchors[0].price;
    const basePrice = anchors[2].price;
    const priceFormatter = series.priceFormatter();

    const levels: Array<{ ratio: number; y: number; price: number }> = [];
    for (const ratio of DEFAULT_FIB_EXTENSION_LEVELS) {
      const price = basePrice + impulse * ratio;
      const y = series.priceToCoordinate(price);
      if (y !== null) {
        levels.push({ ratio, y, price });
      }
    }

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          context.save();

          const leftX = p3.x;
          const rightX = Math.max(p3.x + 160, Math.min(mediaSize.width - 12, p3.x + 280));
          const spanWidth = Math.max(80, rightX - leftX);

          // Subtle bands
          for (let i = 0; i < levels.length - 1; i += 1) {
            const top = Math.min(levels[i].y, levels[i + 1].y);
            const h = Math.abs(levels[i + 1].y - levels[i].y);
            context.fillStyle = hexToRgba(color, (fillOpacity ?? 0.14) * (i % 2 === 0 ? 0.35 : 0.16));
            context.fillRect(leftX, top, spanWidth, h);
          }

          // Dashed trend legs p1 -> p2 -> p3
          context.strokeStyle = hexToRgba(color, 0.65);
          context.lineWidth = 1.25;
          context.setLineDash([4, 4]);
          context.beginPath();
          context.moveTo(p1.x, p1.y);
          context.lineTo(p2.x, p2.y);
          context.lineTo(p3.x, p3.y);
          context.stroke();

          // Extension levels
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          applyCanvasLineStyle(context, lineStyle, lineWidth);
          context.font = '11px "JetBrains Mono", ui-monospace, monospace';
          context.textBaseline = 'bottom';

          for (const lvl of levels) {
            context.beginPath();
            context.moveTo(leftX, lvl.y);
            context.lineTo(leftX + spanWidth, lvl.y);
            context.stroke();

            const label = `${lvl.ratio} (${priceFormatter.format(lvl.price)})`;
            context.fillStyle = color;
            context.fillText(label, leftX + 6, lvl.y - 2);
          }

          context.restore();
        });
        this.drawSelectionHandles(target);
      },
    };
  }
}
