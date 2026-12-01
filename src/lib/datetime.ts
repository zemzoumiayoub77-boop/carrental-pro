import { TZDate } from "@date-fns/tz";
import { COMPANY_TIMEZONE } from "@/i18n/config";

/** Pickup/return slots offered in the booking form (company local time). */
export const TIME_SLOTS = Array.from({ length: 31 }, (_, i) => {
  const minutes = 7 * 60 + i * 30; // 07:00 → 22:00
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/** "2026-12-04" + "10:30" in Casablanca → UTC ISO string, or null if invalid. */
export function companyInstant(day: string, time: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!d || !t) return null;
  const date = new TZDate(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]), 0, COMPANY_TIMEZONE);
  if (date.getDate() !== Number(d[3]) || date.getHours() !== Number(t[1])) return null; // impossible date or DST gap
  return new Date(date.getTime()).toISOString();
}

/** UTC ISO → { date: "YYYY-MM-DD", time: "HH:MM" } in company local time (form defaults). */
export function companyParts(iso: string): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: COMPANY_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
