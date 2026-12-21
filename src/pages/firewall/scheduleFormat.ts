import type { ScheduleTimeRange } from '@/api/modules/firewall';

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** `[1,2,3,4,5]` -> `Mon-Fri`; non-contiguous days are listed. */
export function formatWeekdays(weekdays: number[]): string {
  const sorted = [...new Set(weekdays)].sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  if (sorted.length === 7) return 'Every day';
  const contiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  const name = (d: number) => WEEKDAY_LABELS[d - 1] ?? String(d);
  if (contiguous && sorted.length > 2) return `${name(sorted[0])}-${name(sorted[sorted.length - 1])}`;
  return sorted.map(name).join(', ');
}

/** Parallel month/day arrays -> `12/25, 1/1`. */
export function formatDates(months: number[], days: number[]): string {
  return months.map((m, i) => `${m}/${days[i] ?? '?'}`).join(', ');
}

/** `12/25, 1/1` -> parallel arrays, or an error message. Separators: comma, semicolon or whitespace. */
export function parseDates(text: string): { months: number[]; days: number[] } | { error: string } {
  const months: number[] = [];
  const days: number[] = [];
  for (const token of text.split(/[\s,;]+/).filter(Boolean)) {
    const m = /^(\d{1,2})\/(\d{1,2})$/.exec(token);
    if (!m) return { error: `"${token}" is not a month/day date (use M/D, e.g. 12/25)` };
    const month = Number(m[1]);
    const day = Number(m[2]);
    if (month < 1 || month > 12 || day < 1 || day > MONTH_DAYS[month - 1]) {
      return { error: `"${token}" is not a valid date` };
    }
    months.push(month);
    days.push(day);
  }
  return { months, days };
}

const HOUR_RE = /^([01]?\d|2[0-3]):([0-5]\d)-([01]?\d|2[0-3]):([0-5]\d)$/;

export function isValidHourRange(hour: string): boolean {
  return HOUR_RE.test(hour);
}

/** One-line summary of when a time range is active. */
export function describeTimeRange(range: ScheduleTimeRange): string {
  const when = [formatWeekdays(range.weekdays), formatDates(range.months, range.days)].filter(Boolean).join(' + ');
  return `${when || 'Every day'} ${range.hour}`.trim();
}
