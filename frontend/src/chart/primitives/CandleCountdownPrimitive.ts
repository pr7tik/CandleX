import type { CanvasRenderingTarget2D } from 'fancy-canvas';
import type {
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitiveBase,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import { getTimeframeConfig, type Candle, type ChartSettings, type Timeframe } from '@candlex/shared';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getNextMonthlyCloseSec(referenceSec: number): number {
  const raw = new Date(referenceSec * 1000);
  // Shift by +4h so OANDA's 17:00 NY (21:00/22:00 UTC) monthly open maps to its actual session month
  const session = new Date(referenceSec * 1000 + 4 * 3600_000);
  const nextMonthStartUtcMs = Date.UTC(
    session.getUTCFullYear(),
    session.getUTCMonth() + 1,
    1,
    0,
    0,
    0,
  );
  const rolloverOffsetMs = raw.getUTCHours() >= 20 ? (24 - raw.getUTCHours()) * 3600_000 : 0;
  return Math.floor((nextMonthStartUtcMs - rolloverOffsetMs) / 1000);
}

/**
 * Computes the remaining seconds until the current candle closes for any timeframe.
 */
export function computeCandleCloseRemainingSec(
  timeframe: Timeframe,
  lastCandleTimeSec: number | null,
  nowMs: number = Date.now(),
): number {
  const nowSec = Math.floor(nowMs / 1000);

  if (timeframe === '1M') {
    if (lastCandleTimeSec !== null) {
      const candleCloseSec = getNextMonthlyCloseSec(lastCandleTimeSec);
      if (nowSec < candleCloseSec) {
        return candleCloseSec - nowSec;
      }
      if (nowSec - candleCloseSec < 10) {
        return 0;
      }
    }
    return Math.max(0, getNextMonthlyCloseSec(nowSec) - nowSec);
  }

  const tfSec = getTimeframeConfig(timeframe).seconds || 60;

  if (lastCandleTimeSec !== null) {
    const candleCloseSec = lastCandleTimeSec + tfSec;
    if (nowSec < candleCloseSec) {
      return candleCloseSec - nowSec;
    }
    if (nowSec - candleCloseSec < 10) {
      return 0;
    }
  }

  const remainder = nowSec % tfSec;
  return remainder === 0 ? tfSec : tfSec - remainder;
}

/**
 * Formats remaining seconds like TradingView:
 * - >= 24h: "3d 8h"
 * - >= 1h:  "14:05:12"
 * - < 1h:   "04:23"
 */
export function formatCandleCountdown(remainingSec: number): string {
  const clamped = Math.max(0, Math.floor(remainingSec));

  if (clamped >= 86400) {
    const days = Math.floor(clamped / 86400);
    const hours = Math.floor((clamped % 86400) / 3600);
    return `${days}d ${hours}h`;
  }

  if (clamped >= 3600) {
    const hours = Math.floor(clamped / 3600);
    const mins = Math.floor((clamped % 3600) / 60);
    const secs = clamped % 60;
    return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
  }

  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${pad2(mins)}:${pad2(secs)}`;
}

function getContrastingTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance (sRGB)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68 ? '#111113' : '#ffffff';
}

export interface CandleCountdownProviders {
  getCandles: () => readonly Candle[];
  getTimeframe: () => Timeframe;
  getSettings: () => ChartSettings;
  isReplayActive: () => boolean;
  isMarketClosed?: () => boolean;
}

class CountdownPriceAxisPaneView implements IPrimitivePaneView {
  constructor(private readonly rendererFactory: () => IPrimitivePaneRenderer | null) {}

  zOrder(): PrimitivePaneViewZOrder {
    return 'top';
  }

  renderer(): IPrimitivePaneRenderer | null {
    return this.rendererFactory();
  }
}

export class CandleCountdownPrimitive implements ISeriesPrimitiveBase<SeriesAttachedParameter<Time>> {
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private wasVisible = false;
  private readonly _priceAxisPaneViews: readonly IPrimitivePaneView[];

  constructor(private readonly providers: CandleCountdownProviders) {
    this._priceAxisPaneViews = [new CountdownPriceAxisPaneView(() => this.createRenderer())];
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
    this.requestUpdate?.();
  }

  detached(): void {
    this.series = null;
    this.requestUpdate = null;
    this.wasVisible = false;
  }

  tick(): void {
    const shouldShow = Boolean(
      this.series &&
        !this.providers.isReplayActive() &&
        !this.providers.isMarketClosed?.() &&
        this.providers.getCandles().length > 0,
    );
    if (!shouldShow && !this.wasVisible) {
      return;
    }
    this.wasVisible = shouldShow;
    this.requestUpdate?.();
  }

  priceAxisPaneViews(): readonly IPrimitivePaneView[] {
    if (!this.series || this.providers.isReplayActive() || this.providers.isMarketClosed?.()) {
      return [];
    }
    const candles = this.providers.getCandles();
    if (candles.length === 0) return [];
    return this._priceAxisPaneViews;
  }

  private createRenderer(): IPrimitivePaneRenderer | null {
    if (!this.series || this.providers.isReplayActive() || this.providers.isMarketClosed?.()) {
      this.wasVisible = false;
      return null;
    }

    const candles = this.providers.getCandles();
    if (candles.length === 0) {
      this.wasVisible = false;
      return null;
    }

    const lastCandle = candles[candles.length - 1];
    const priceY = this.series.priceToCoordinate(lastCandle.close);
    if (priceY === null) {
      this.wasVisible = false;
      return null;
    }
    this.wasVisible = true;

    const timeframe = this.providers.getTimeframe();
    const settings = this.providers.getSettings();
    const isBullish = lastCandle.close >= lastCandle.open;
    const badgeBg = isBullish ? settings.bullishColor : settings.bearishColor;
    const textColor = getContrastingTextColor(badgeBg);

    const priceText = this.series.priceFormatter().format(lastCandle.close);
    const remainingSec = computeCandleCloseRemainingSec(timeframe, lastCandle.time);
    const countdownText = formatCandleCountdown(remainingSec);

    return {
      draw: (target: CanvasRenderingTarget2D) => {
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          if (priceY < -20 || priceY > mediaSize.height + 20) return;

          const boxHeight = 36;
          const boxX = 1;
          const boxW = Math.max(36, mediaSize.width - 2);
          const boxY = Math.max(
            2,
            Math.min(mediaSize.height - boxHeight - 2, Math.round(priceY - 10)),
          );

          context.save();

          // Unified rounded price + countdown badge on the right price axis
          context.fillStyle = badgeBg;
          context.beginPath();
          context.roundRect(boxX, boxY, boxW, boxHeight, 3);
          context.fill();

          const padX = mediaSize.width < 66 ? 3 : 5;
          const availWidth = Math.max(24, boxW - padX * 2);
          const centerX = boxX + boxW / 2;
          const fontFamily =
            '"JetBrains Mono", "SFMono-Regular", Consolas, ui-monospace, monospace';

          const fitText = (
            text: string,
            weight: number,
            baseSize: number,
          ): string => {
            context.font = `${weight} ${baseSize}px ${fontFamily}`;
            const measured = context.measureText(text).width;
            if (measured <= availWidth || measured <= 0) {
              return context.font;
            }
            const scaled = Math.max(7.5, Math.floor(((baseSize * availWidth) / measured) * 10) / 10);
            return `${weight} ${scaled}px ${fontFamily}`;
          };

          context.textAlign = 'center';
          context.textBaseline = 'middle';

          // Line 1: Current price aligned with last-price line
          context.fillStyle = textColor;
          context.font = fitText(priceText, 600, mediaSize.width < 66 ? 10.5 : 11.5);
          context.fillText(priceText, centerX, boxY + 11);

          // Line 2: Countdown to current candle close
          context.globalAlpha = 0.88;
          context.font = fitText(countdownText, 500, mediaSize.width < 66 ? 9.5 : 10.5);
          context.fillText(countdownText, centerX, boxY + 26);

          context.restore();
        });
      },
    };
  }
}
