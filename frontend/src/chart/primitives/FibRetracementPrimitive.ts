import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { DEFAULT_FIB_RETRACEMENT_LEVELS } from '@candlex/shared';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { applyCanvasLineStyle, hexToRgba } from './coordinateUtils';

export class FibRetracementPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 2 || this.drawing.anchors.length < 2 || !this.series) {
      return null;
    }
    const [p1, p2] = this.screenPoints;
    const p1Price = this.drawing.anchors[0].price;
    const p2Price = this.drawing.anchors[1].price;
    const diff = p2Price - p1Price;

    const levels: Array<{ ratio: number; y: number; price: number }> = [];
    for (const ratio of DEFAULT_FIB_RETRACEMENT_LEVELS) {
      const price = p2Price - diff * ratio;
      const y = this.series.priceToCoordinate(price);
      if (y !== null) {
        levels.push({ ratio, y, price });
      }
    }

    const leftX = Math.min(p1.x, p2.x);
    const rightX = Math.max(p1.x, p2.x);
    const spanWidth = Math.max(40, rightX - leftX);
    const { color, lineWidth, lineStyle, fillOpacity } = this.drawing.style;
    const priceFormatter = this.series.priceFormatter();

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context }) => {
          context.save();

          // Subtle background bands between consecutive levels
          for (let i = 0; i < levels.length - 1; i += 1) {
            const top = Math.min(levels[i].y, levels[i + 1].y);
            const h = Math.abs(levels[i + 1].y - levels[i].y);
            const alpha = i % 2 === 0 ? (fillOpacity ?? 0.14) * 0.45 : (fillOpacity ?? 0.14) * 0.2;
            context.fillStyle = hexToRgba(color, alpha);
            context.fillRect(leftX, top, spanWidth, h);
          }

          // Diagonal anchor trend guide
          context.strokeStyle = hexToRgba(color, 0.55);
          context.lineWidth = 1;
          context.setLineDash([4, 4]);
          context.beginPath();
          context.moveTo(p1.x, p1.y);
          context.lineTo(p2.x, p2.y);
          context.stroke();

          // Fib level lines + labels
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
