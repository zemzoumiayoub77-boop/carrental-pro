import { companyInstant, companyParts } from "@/lib/datetime";

/** Calendar maths on local "YYYY-MM-DD" keys (company timezone), DST-safe. */
const toUtc = (key: string) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (key: string, n: number) => fromUtc(toUtc(key) + n * 86_400_000);
export const dayDiff = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86_400_000);

export type CalendarView = "month" | "week";

export function calendarRange(view: CalendarView, anchor: string) {
  let first: string;
  let count: number;
  if (view === "week") {
    const weekday = (new Date(toUtc(anchor)).getUTCDay() + 6) % 7; // Monday = 0
    first = addDays(anchor, -weekday);
    count = 7;
  } else {
    first = `${anchor.slice(0, 7)}-01`;
    const next = new Date(toUtc(first));
    next.setUTCMonth(next.getUTCMonth() + 1);
    count = dayDiff(first, fromUtc(next.getTime()));
  }
  const days = Array.from({ length: count }, (_, i) => addDays(first, i));
  const prev = view === "week" ? addDays(first, -7) : addDays(first, -1).slice(0, 7) + "-01";
  const next = view === "week" ? addDays(first, 7) : addDays(first, count);
  return {
    days,
    fromIso: companyInstant(first, "00:00")!,
    toIso: companyInstant(addDays(first, count), "00:00")!,
    prev,
    next,
  };
}

/** Grid columns (1-based, end exclusive) for an event clipped to the visible days. */
export function eventColumns(days: string[], startIso: string, endIso: string) {
  const startKey = companyParts(startIso).date;
  // An event ending exactly at midnight does not occupy that day.
  const endKey = companyParts(new Date(new Date(endIso).getTime() - 1).toISOString()).date;
  const first = Math.max(0, dayDiff(days[0], startKey));
  const last = Math.min(days.length - 1, dayDiff(days[0], endKey));
  if (last < 0 || first > days.length - 1 || last < first) return null;
  return { start: first + 1, end: last + 2, clippedStart: dayDiff(days[0], startKey) < 0, clippedEnd: dayDiff(days[0], endKey) > days.length - 1 };
}
