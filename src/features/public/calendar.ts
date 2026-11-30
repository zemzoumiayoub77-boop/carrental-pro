import { TZDate } from "@date-fns/tz";
import { COMPANY_TIMEZONE } from "@/i18n/config";

export type DayState = "past" | "busy" | "free";
export type CalendarDay = { iso: string; day: number; state: DayState } | null; // null = padding cell
export type CalendarMonth = { year: number; month: number; days: CalendarDay[] };

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Month grids (weeks start on Monday) with each day marked past / busy / free.
 * A day is busy if any occupied range overlaps it, in Casablanca local time.
 */
export function buildMonths(
  busy: { starts_at: string; ends_at: string }[],
  now: Date = new Date(),
  count = 2,
): CalendarMonth[] {
  const today = new TZDate(now, COMPANY_TIMEZONE);
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const ranges = busy.map((r) => [new Date(r.starts_at).getTime(), new Date(r.ends_at).getTime()] as const);

  const months: CalendarMonth[] = [];
  for (let m = 0; m < count; m++) {
    const first = new TZDate(today.getFullYear(), today.getMonth() + m, 1, 0, 0, 0, COMPANY_TIMEZONE);
    const year = first.getFullYear();
    const month = first.getMonth();
    const daysInMonth = new TZDate(year, month + 1, 0, 0, 0, 0, COMPANY_TIMEZONE).getDate();
    const leading = (first.getDay() + 6) % 7; // Monday = 0

    const days: CalendarDay[] = Array.from({ length: leading }, () => null);
    for (let d = 1; d <= daysInMonth; d++) {
      const start = new TZDate(year, month, d, 0, 0, 0, COMPANY_TIMEZONE).getTime();
      const end = new TZDate(year, month, d + 1, 0, 0, 0, COMPANY_TIMEZONE).getTime();
      const iso = `${year}-${pad(month + 1)}-${pad(d)}`;
      const state: DayState =
        iso < todayKey ? "past" : ranges.some(([s, e]) => s < end && e > start) ? "busy" : "free";
      days.push({ iso, day: d, state });
    }
    months.push({ year, month, days });
  }
  return months;
}
