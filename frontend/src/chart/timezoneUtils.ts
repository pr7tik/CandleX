import { TickMarkType, type Time } from 'lightweight-charts';
import {
  CHART_TIMEZONE_OPTIONS,
  type ChartTimezoneOption,
  type ChartTimezoneSetting,
  type Timeframe,
} from '@candlex/shared';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const FOUR_HOURS_MS = 4 * 3600_000;
const ONE_DAY_MS = 24 * 3600_000;

export function isIntradayTimeframe(timeframe: Timeframe): boolean {
  return (
    timeframe === '1m' ||
    timeframe === '5m' ||
    timeframe === '15m' ||
    timeframe === '30m' ||
    timeframe === '1h' ||
    timeframe === '4h'
  );
}

export function getTimezoneOption(tz?: ChartTimezoneSetting): ChartTimezoneOption {
  return (
    CHART_TIMEZONE_OPTIONS.find((opt) => opt.id === tz) ?? CHART_TIMEZONE_OPTIONS[0]
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function resolveTimeToEpochMs(time: Time): number | null {
  if (typeof time === 'number') {
    return time * 1000;
  }
  if (typeof time === 'string') {
    const parsed = Date.parse(time);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (time && typeof time === 'object' && 'year' in time) {
    return Date.UTC(time.year, time.month - 1, time.day);
  }
  return null;
}

/**
 * Resolves a candle timestamp into its display Date (read via getUTC* methods):
 * - Intraday (1m..4h): exact wall-clock date/time in the user's selected timezone.
 * - 1D / 1M: accounts for OANDA's 17:00 NY (21:00/22:00 UTC) session rollover (+4h)
 *   so daily and monthly candles always display their actual trading day / month.
 * - 1W: accounts for OANDA's Friday 17:00 NY weekly alignment, mapping to the
 *   Monday opening date of that trading week.
 */
export function resolveDisplayDate(
  epochMs: number,
  timeframe: Timeframe,
  tz?: ChartTimezoneSetting,
): Date {
  if (timeframe === '1D' || timeframe === '1M') {
    return new Date(epochMs + FOUR_HOURS_MS);
  }

  if (timeframe === '1W') {
    const shifted = new Date(epochMs + FOUR_HOURS_MS);
    const dow = shifted.getUTCDay();
    if (dow === 6) {
      // Friday 21:00/22:00 UTC -> Saturday after +4h -> advance to Monday
      return new Date(shifted.getTime() + 2 * ONE_DAY_MS);
    }
    if (dow === 0) {
      // Sunday -> advance to Monday
      return new Date(shifted.getTime() + ONE_DAY_MS);
    }
    return shifted;
  }

  const opt = getTimezoneOption(tz);
  return new Date(epochMs + opt.offsetMinutes * 60_000);
}

export function formatClockForTimezone(date: Date, tz?: ChartTimezoneSetting): string {
  const opt = getTimezoneOption(tz);
  const d = new Date(date.getTime() + opt.offsetMinutes * 60_000);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())} ${opt.shortLabel}`;
}

export function formatChartTimestamp(
  timeSec: number,
  timeframe: Timeframe,
  tz?: ChartTimezoneSetting,
): string {
  const d = resolveDisplayDate(timeSec * 1000, timeframe, tz);
  const weekday = SHORT_WEEKDAYS[d.getUTCDay()];
  const day = pad2(d.getUTCDate());
  const mon = SHORT_MONTHS[d.getUTCMonth()];
  const yr = String(d.getUTCFullYear()).slice(-2);

  if (timeframe === '1M') {
    return `${mon} '${yr}`;
  }
  if (timeframe === '1D' || timeframe === '1W') {
    return `${weekday} ${day} ${mon} '${yr}`;
  }

  const hh = pad2(d.getUTCHours());
  const mm = pad2(d.getUTCMinutes());
  return `${weekday} ${day} ${mon} '${yr}  ${hh}:${mm}`;
}

export function createChartTimeFormatter(
  tz?: ChartTimezoneSetting,
  timeframe: Timeframe = '1D',
): (time: Time) => string {
  return (time: Time): string => {
    const ms = resolveTimeToEpochMs(time);
    if (ms === null) return '';
    return formatChartTimestamp(Math.floor(ms / 1000), timeframe, tz);
  };
}

export function createTickMarkFormatter(
  tz?: ChartTimezoneSetting,
  timeframe: Timeframe = '1D',
  getVisibleSpanSec?: () => number | null,
): (time: Time, tickMarkType: TickMarkType) => string {
  const opt = getTimezoneOption(tz);

  return (time: Time, tickMarkType: TickMarkType): string => {
    const ms = resolveTimeToEpochMs(time);
    if (ms === null) return '';
    const d = resolveDisplayDate(ms, timeframe, tz);
    const yr = d.getUTCFullYear();
    const mon = SHORT_MONTHS[d.getUTCMonth()];
    const day = d.getUTCDate();

    // Monthly timeframe: always show YYYY on Jan and MMM on other months
    if (timeframe === '1M') {
      return d.getUTCMonth() === 0 ? String(yr) : mon;
    }

    // Weekly timeframe: date-only labels (never intraday HH:MM)
    if (timeframe === '1W') {
      if (tickMarkType === TickMarkType.Year) return String(yr);
      if (tickMarkType === TickMarkType.Month) return mon;
      return String(day);
    }

    // Daily timeframe: date-only labels with accurate NY-session month/year rollovers
    if (timeframe === '1D') {
      if (day === 1 && d.getUTCMonth() === 0) return String(yr);
      if (day === 1) return mon;
      if (tickMarkType === TickMarkType.Year) {
        if (d.getUTCMonth() === 0 && day <= 4 && !(day === 2 && d.getUTCDay() !== 1)) {
          return String(yr);
        }
        return String(day);
      }
      if (tickMarkType === TickMarkType.Month) {
        // Avoid duplicate month label when the 1st was already a trading day
        if (day === 2 && d.getUTCDay() !== 1) return String(day);
        if (day <= 4) return mon;
        return String(day);
      }
      return String(day);
    }

    // Intraday timeframes (1m, 5m, 15m, 30m, 1h, 4h)
    const hh = d.getUTCHours();
    const mm = d.getUTCMinutes();
    const hhmm = `${pad2(hh)}:${pad2(mm)}`;

    // Exact midnight in the selected timezone always shows the new calendar boundary
    if (hh === 0 && mm === 0) {
      if (day === 1 && d.getUTCMonth() === 0) return String(yr);
      if (day === 1) return mon;
      return `${day} ${mon}`;
    }

    if (tickMarkType === TickMarkType.Year) {
      return d.getUTCMonth() === 0 && day <= 3 ? String(yr) : `${day} ${mon}`;
    }

    if (tickMarkType === TickMarkType.Month) {
      return day <= 3 ? mon : `${day} ${mon}`;
    }

    if (tickMarkType === TickMarkType.DayOfMonth) {
      if (opt.offsetMinutes === 0) {
        return day === 1 ? mon : String(day);
      }
      const visibleSpanSec = getVisibleSpanSec?.() ?? null;
      if (visibleSpanSec !== null && visibleSpanSec <= 36 * 3600) {
        return hhmm;
      }
      if (visibleSpanSec !== null && visibleSpanSec > 96 * 3600) {
        return `${day} ${mon}`;
      }
      return `${day} ${mon} ${hhmm}`;
    }

    if (tickMarkType === TickMarkType.TimeWithSeconds) {
      return `${hhmm}:${pad2(d.getUTCSeconds())}`;
    }

    return hhmm;
  };
}
