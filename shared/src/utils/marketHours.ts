import { getTimeframeConfig } from '../constants/timeframes.js';
import type { Candle, InstrumentCategory, MarketDataSource, Timeframe } from '../types/market.js';

const NY_PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function getNewYorkDayAndMinutes(nowMs: number): { weekday: string; minutesOfDay: number } {
  const parts = NY_PARTS_FORMATTER.formatToParts(new Date(nowMs));
  let weekday = '';
  let hour = 0;
  let minute = 0;

  for (const part of parts) {
    if (part.type === 'weekday') weekday = part.value;
    else if (part.type === 'hour') hour = Number(part.value) % 24;
    else if (part.type === 'minute') minute = Number(part.value);
  }

  return {
    weekday,
    minutesOfDay: hour * 60 + minute,
  };
}

/**
 * Global Forex / OANDA CFD weekend market closure:
 * Closes Friday 17:00 America/New_York and reopens Sunday 17:00 America/New_York.
 */
export function isWeekendMarketClosed(nowMs: number = Date.now()): boolean {
  const { weekday, minutesOfDay } = getNewYorkDayAndMinutes(nowMs);
  const marketBoundaryMin = 17 * 60;

  if (weekday === 'Sat') return true;
  if (weekday === 'Fri' && minutesOfDay >= marketBoundaryMin) return true;
  if (weekday === 'Sun' && minutesOfDay < marketBoundaryMin) return true;
  return false;
}

export interface MarketClosedCheckInput {
  dataSource: MarketDataSource;
  category?: InstrumentCategory;
  tradeable?: boolean;
  quoteTime?: string | null;
  lastCandle?: Pick<Candle, 'time' | 'complete'> | null;
  timeframe?: Timeframe;
  nowMs?: number;
}

/**
 * Determines whether the market is currently closed for an instrument.
 * Uses OANDA's `tradeable` flag as primary truth when available, with NY weekend
 * session and completed-bar staleness fallbacks.
 */
export function isMarketClosed(input: MarketClosedCheckInput): boolean {
  if (input.dataSource === 'mock' || input.dataSource === 'sample') {
    return false;
  }

  const nowMs = input.nowMs ?? Date.now();
  const weekendClosed = input.category !== 'crypto' && isWeekendMarketClosed(nowMs);

  if (input.tradeable === false) {
    return true;
  }

  if (input.tradeable === true) {
    if (!weekendClosed) {
      return false;
    }
    const quoteMs = input.quoteTime ? Date.parse(input.quoteTime) : Number.NaN;
    if (Number.isFinite(quoteMs) && nowMs - quoteMs <= 90_000) {
      return false;
    }
    return true;
  }

  if (weekendClosed) {
    return true;
  }

  // Fallback when tradeable is not yet known: if OANDA marks the latest candle complete
  // well past its close boundary (e.g. market holiday), no active candle is forming.
  if (
    input.category !== 'crypto' &&
    input.lastCandle?.complete === true &&
    input.timeframe &&
    input.timeframe !== '1W' &&
    input.timeframe !== '1M'
  ) {
    const tfSec = getTimeframeConfig(input.timeframe).seconds || 60;
    const nowSec = Math.floor(nowMs / 1000);
    if (nowSec >= input.lastCandle.time + tfSec + 15) {
      return true;
    }
  }

  return false;
}
