import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { hexToRgba } from './coordinateUtils';

function drawOutlinedPill(
  context: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  prefix: string,
  valueText: string,
  borderColor: string,
  fillColor: string,
  pillHeight = 24,
  radius = 8,
  mediaWidth = 2000,
): { x: number; y: number; w: number; h: number } {
  context.font = '400 11px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  const prefixW = context.measureText(prefix).width;
  context.font = '600 11px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  const valueW = context.measureText(valueText).width;

  const padX = 12;
  const pillW = prefixW + valueW + padX * 2;
  const pillX = Math.max(4, Math.min(mediaWidth - pillW - 4, centerX - pillW / 2));

  context.fillStyle = fillColor;
  context.strokeStyle = borderColor;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(pillX, topY, pillW, pillHeight, radius);
  context.fill();
  context.stroke();

  context.textAlign = 'left';
  context.textBaseline = 'middle';
  const textY = topY + pillHeight / 2 + 0.5;

  context.fillStyle = '#f8fafc';
  context.font = '400 11px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  context.fillText(prefix, pillX + padX, textY);

  context.font = '600 11px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  context.fillText(valueText, pillX + padX + prefixW, textY);

  return { x: pillX, y: topY, w: pillW, h: pillHeight };
}

export class PositionPrimitive extends BaseDrawingPrimitive {
  protected createRenderer(): IPrimitivePaneRenderer | null {
    if (this.screenPoints.length < 3 || this.drawing.anchors.length < 3 || !this.series) {
      return null;
    }

    const [pEntry, pTarget, pStop] = this.screenPoints;
    const [aEntry, aTarget, aStop] = this.drawing.anchors;
    const isLong = this.drawing.toolType === 'long_position';
    const {
      color,
      lineWidth,
      fillOpacity = 0.22,
      upColor: customUpColor,
      downColor: customDownColor,
    } = this.drawing.style;

    const upColor = customUpColor ?? (isLong ? '#089981' : '#f23645');
    const downColor = customDownColor ?? (isLong ? '#f23645' : '#089981');

    const pUp = isLong ? pTarget : pStop;
    const pDown = isLong ? pStop : pTarget;

    const leftX = Math.min(pEntry.x, pTarget.x, pStop.x);
    const rightX = Math.max(pEntry.x, pTarget.x, pStop.x);
    const boxWidth = Math.max(24, rightX - leftX);

    const upTop = Math.min(pEntry.y, pUp.y);
    const upHeight = Math.abs(pEntry.y - pUp.y);

    const downTop = Math.min(pEntry.y, pDown.y);
    const downHeight = Math.abs(pDown.y - pEntry.y);

    const topEdgeY = Math.min(upTop, downTop);
    const bottomEdgeY = Math.max(upTop + upHeight, downTop + downHeight);

    const reward = Math.abs(aTarget.price - aEntry.price);
    const risk = Math.abs(aEntry.price - aStop.price);
    const rrRatio = risk > 0 ? reward / risk : 0;

    const priceFormatter = this.series.priceFormatter();
    const showOverlay = this.isHovered || this.isSelected;
    const zoneAlpha = Math.max(0.06, Math.min(0.65, fillOpacity));
    const strokePx = Math.max(1, lineWidth);

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          context.save();
          context.setLineDash([]);

          // Borderless Up & Down zone fills
          context.fillStyle = hexToRgba(upColor, zoneAlpha);
          context.fillRect(leftX, upTop, boxWidth, upHeight);

          context.fillStyle = hexToRgba(downColor, zoneAlpha);
          context.fillRect(leftX, downTop, boxWidth, downHeight);

          // Thin horizontal top, entry, and bottom lines only (no left/right side borders)
          context.lineWidth = strokePx;

          context.strokeStyle = upColor;
          context.beginPath();
          context.moveTo(leftX, topEdgeY);
          context.lineTo(leftX + boxWidth, topEdgeY);
          context.stroke();

          context.strokeStyle = color;
          context.beginPath();
          context.moveTo(leftX, pEntry.y);
          context.lineTo(leftX + boxWidth, pEntry.y);
          context.stroke();

          context.strokeStyle = downColor;
          context.beginPath();
          context.moveTo(leftX, bottomEdgeY);
          context.lineTo(leftX + boxWidth, bottomEdgeY);
          context.stroke();

          if (showOverlay) {
            const centerX = leftX + boxWidth / 2;
            const stemLen = 8;
            const pillH = 24;

            const topPrefix = isLong ? 'Target: ' : 'Stop: ';
            const topValue = isLong
              ? priceFormatter.format(aTarget.price)
              : priceFormatter.format(aStop.price);

            const bottomPrefix = isLong ? 'Stop: ' : 'Target: ';
            const bottomValue = isLong
              ? priceFormatter.format(aStop.price)
              : priceFormatter.format(aTarget.price);

            // Top outlined pill + vertical stem connector
            const topPillY = Math.max(4, topEdgeY - stemLen - pillH);
            drawOutlinedPill(
              context,
              centerX,
              topPillY,
              topPrefix,
              topValue,
              upColor,
              'rgba(11, 14, 20, 0.88)',
              pillH,
              8,
              mediaSize.width,
            );
            context.strokeStyle = upColor;
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(centerX, topPillY + pillH);
            context.lineTo(centerX, topEdgeY);
            context.stroke();

            // Bottom outlined pill + vertical stem connector
            const bottomPillY = Math.min(mediaSize.height - pillH - 4, bottomEdgeY + stemLen);
            drawOutlinedPill(
              context,
              centerX,
              bottomPillY,
              bottomPrefix,
              bottomValue,
              downColor,
              'rgba(11, 14, 20, 0.88)',
              pillH,
              8,
              mediaSize.width,
            );
            context.strokeStyle = downColor;
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(centerX, bottomEdgeY);
            context.lineTo(centerX, bottomPillY);
            context.stroke();

            // Center Risk/Reward Ratio outlined pill inside taller zone
            let rrCenterY: number;
            if (downHeight >= upHeight && downHeight >= pillH + 16) {
              rrCenterY = downTop + downHeight * 0.42;
            } else if (upHeight >= pillH + 16) {
              rrCenterY = upTop + upHeight * 0.58;
            } else {
              rrCenterY = pEntry.y;
            }
            const rrPillY = Math.max(
              4,
              Math.min(mediaSize.height - pillH - 4, rrCenterY - pillH / 2),
            );
            drawOutlinedPill(
              context,
              centerX,
              rrPillY,
              'Risk/Reward Ratio: ',
              rrRatio.toFixed(2),
              'rgba(255, 255, 255, 0.72)',
              'rgba(11, 14, 20, 0.55)',
              pillH,
              8,
              mediaSize.width,
            );

            // Hover / Selection anchor nodes
            const nodeStroke = this.drawing.locked ? '#94a3b8' : '#3b82f6';
            context.fillStyle = '#000000';
            context.strokeStyle = nodeStroke;
            context.lineWidth = 1.75;

            context.beginPath();
            context.arc(pEntry.x, pEntry.y, 4.5, 0, Math.PI * 2);
            context.fill();
            context.stroke();

            const rightMidHandle = { x: rightX, y: pEntry.y };
            for (const corner of [pTarget, pStop, rightMidHandle]) {
              context.beginPath();
              context.roundRect(corner.x - 4.5, corner.y - 4.5, 9, 9, 2);
              context.fill();
              context.stroke();
            }
          }

          context.restore();
        });
      },
    };
  }
}
