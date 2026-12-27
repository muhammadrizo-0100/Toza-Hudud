import { BadRequestException } from '@nestjs/common';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Uzbekistan keeps UTC+5 all year, so the server's own time zone is never used. */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DEFAULT_TREND_DAYS = 7;
const MAX_TREND_DAYS = 366;

export interface DateRange {
  start?: Date;
  end?: Date;
}

function parseBound(value: string | undefined, timeOfDay: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T${timeOfDay}+05:00` : value);
  if (Number.isNaN(date.getTime())) throw new BadRequestException('Sana noto‘g‘ri kiritilgan');
  return date;
}

/** Accepts instants (what the web clients send) and plain dates, which mean whole Tashkent days. */
export function parseDateRange(startDate?: string, endDate?: string): DateRange {
  return { start: parseBound(startDate, '00:00:00.000'), end: parseBound(endDate, '23:59:59.999') };
}

/** SQL condition on requests aliased `r`; every figure of a page must use the same one. */
export function createdWithin(range: DateRange): { condition: string; params: Record<string, Date> } {
  const parts: string[] = [];
  const params: Record<string, Date> = {};
  if (range.start) {
    parts.push('r.created_at >= :startDate');
    params.startDate = range.start;
  }
  if (range.end) {
    parts.push('r.created_at <= :endDate');
    params.endDate = range.end;
  }
  return { condition: parts.join(' AND ') || '1=1', params };
}

export function tashkentDay(instant: Date): string {
  return new Date(instant.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Days of the trend chart: the chosen period, or the last week; at most its latest year. */
export function trendDays(range: DateRange, now = new Date()): string[] {
  const until = range.end ?? now;
  const first = tashkentDay(range.start ?? new Date(until.getTime() - (DEFAULT_TREND_DAYS - 1) * DAY_MS));
  const days: string[] = [];
  for (let at = Date.parse(tashkentDay(until)); days.length < MAX_TREND_DAYS; at -= DAY_MS) {
    const day = new Date(at).toISOString().slice(0, 10);
    if (day < first) break;
    days.unshift(day);
  }
  return days;
}
