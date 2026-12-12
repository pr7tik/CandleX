import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import type { Candle, Timeframe } from '@candlex/shared';
import { BaseDrawingPrimitive } from './BaseDrawingPrimitive';
import { getBarCloseTimeSec, hexToRgba, timeToScreenX } from './coordinateUtils';

export interface PositionProgress {
  status: 'target' | 'stop' | 'open';
  exitTime: number;
  exitPrice: number;
  isProfit: boolean;
}

export function computePositionProgress(
  candles: readonly Candle[],
  isLong: boolean,
  startTime: number,
  endTime: number,
  entryPrice: number,
  targetPrice: number,
  stopPrice: number,
  timeframe?: Timeframe,
): PositionProgress | null {
  if (candles.length === 0) return null;

  // Binary search for the first candle with time >= startTime
  let lo = 0;
  let hi = candles.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time < startTime) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  let lastCandle: Candle | null = null;
  for (let i = lo; i < candles.length; i += 1) {
    const c = candles[i];
    if (c.time > endTime) break;
    lastCandle = c;

    const hitStop = isLong ? c.low <= stopPrice : c.high >= stopPrice;
    const hitTarget = isLong ? c.high >= targetPrice : c.low <= targetPrice;

    if (hitStop && hitTarget) {
      const stopFirst = Math.abs(c.open - stopPrice) <= Math.abs(c.open - targetPrice);
      return stopFirst
        ? { status: 'stop', exitTime: c.time, exitPrice: stopPrice, isProfit: false }
        : { status: 'target', exitTime: c.time, exitPrice: targetPrice, isProfit: true };
    }
    if (hitTarget) {
      return { status: 'target', exitTime: c.time, exitPrice: targetPrice, isProfit: true };
    }
    if (hitStop) {
      return { status: 'stop', exitTime: c.time, exitPrice: stopPrice, isProfit: false };
    }
  }

  // On higher timeframes (e.g. 1D, 1W, 1M), an intraday position can lie entirely inside
  // a single containing candle whose open timestamp precedes startTime.
  let fallbackExitTime: number | null = null;
  if (!lastCandle && timeframe && lo > 0) {
    const containingIdx = lo - 1;
    const containingBar = candles[containingIdx];
    const barClose = getBarCloseTimeSec(candles, containingIdx, timeframe);
    if (containingBar.time <= startTime && startTime < barClose) {
      lastCandle = containingBar;
      fallbackExitTime = Math.max(startTime, Math.min(endTime, barClose - 1));
    }
  }

  if (!lastCandle) return null;

  const minBound = Math.min(targetPrice, stopPrice);
  const maxBound = Math.max(targetPrice, stopPrice);
  const exitPrice = Math.max(minBound, Math.min(maxBound, lastCandle.close));
  const isProfit = isLong ? exitPrice >= entryPrice : exitPrice <= entryPrice;

  return {
    status: 'open',
    exitTime: fallbackExitTime ?? lastCandle.time,
    exitPrice,
    isProfit,
  };
}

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
    const rawRightX = Math.max(pEntry.x, pTarget.x, pStop.x);
    const boxWidth = Math.max(3, rawRightX - leftX);
    const rightX = leftX + boxWidth;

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
    const baseZoneAlpha = Math.max(0.06, Math.min(0.45, zoneAlpha * 0.72));
    const reachedZoneAlpha = Math.max(0.14, Math.min(0.55, zoneAlpha * 1.15));
    const strokePx = Math.max(1, lineWidth);

    const profitColor = isLong ? upColor : downColor;
    const lossColor = isLong ? downColor : upColor;

    const candles = this.providers.getCandles();
    const timeframe = this.providers.getTimeframe();
    const startTime = Math.min(aEntry.time, aTarget.time, aStop.time);
    const endTime = Math.max(aEntry.time, aTarget.time, aStop.time);
    const progress = computePositionProgress(
      candles,
      isLong,
      startTime,
      endTime,
      aEntry.price,
      aTarget.price,
      aStop.price,
      timeframe,
    );

    let exitX: number | null = null;
    let exitY: number | null = null;
    if (progress && this.chart) {
      const rawX = timeToScreenX(progress.exitTime, this.chart, candles, timeframe);
      const rawY = this.series.priceToCoordinate(progress.exitPrice);
      if (rawX !== null && rawY !== null) {
        exitX = Math.max(leftX, Math.min(rightX, rawX));
        exitY = Math.max(topEdgeY, Math.min(bottomEdgeY, rawY));
      }
    }

    const showProgressLine = this.providers.getShowPositionProgressLine?.() ?? true;

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          context.save();
          context.setLineDash([]);

          // Borderless Up & Down base zone fills
          context.fillStyle = hexToRgba(upColor, baseZoneAlpha);
          context.fillRect(leftX, upTop, boxWidth, upHeight);

          context.fillStyle = hexToRgba(downColor, baseZoneAlpha);
          context.fillRect(leftX, downTop, boxWidth, downHeight);

          // Highlighted reached target / loss sub-region from entry to exit
          if (progress && exitX !== null && exitY !== null) {
            const reachedW = Math.max(0, exitX - leftX);
            const reachedTop = Math.min(pEntry.y, exitY);
            const reachedH = Math.abs(exitY - pEntry.y);
            if (reachedW > 0 && reachedH > 0) {
              const reachedColor = progress.isProfit ? profitColor : lossColor;
              context.fillStyle = hexToRgba(reachedColor, reachedZoneAlpha);
              context.fillRect(leftX, reachedTop, reachedW, reachedH);
            }
          }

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

          // Optional dotted/dashed diagonal line with arrowhead from entry start to exit point
          if (showProgressLine && progress && exitX !== null && exitY !== null) {
            const dx = exitX - leftX;
            const dy = exitY - pEntry.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 2) {
              context.strokeStyle = 'rgba(160, 168, 180, 0.78)';
              context.lineWidth = 1.25;
              context.setLineDash([4, 4]);
              context.beginPath();
              context.moveTo(leftX, pEntry.y);
              context.lineTo(exitX, exitY);
              context.stroke();

              // Open-chevron arrowhead at exit point
              const angle = Math.atan2(dy, dx);
              const maxHeadByWidth = boxWidth < 12 ? Math.max(2.5, boxWidth * 0.75) : 7;
              const headLen = Math.min(7, maxHeadByWidth, dist * 0.35);
              const spread = Math.PI / 6.5;
              context.setLineDash([]);
              context.beginPath();
              context.moveTo(
                exitX - headLen * Math.cos(angle - spread),
                exitY - headLen * Math.sin(angle - spread),
              );
              context.lineTo(exitX, exitY);
              context.lineTo(
                exitX - headLen * Math.cos(angle + spread),
                exitY - headLen * Math.sin(angle + spread),
              );
              context.stroke();
            }
          }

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
            const nodeStroke = this.isDrawingLocked() ? '#94a3b8' : '#3b82f6';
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
