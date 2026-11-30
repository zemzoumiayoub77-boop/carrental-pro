import { TZDate } from "@date-fns/tz";
import { COMPANY_TIMEZONE } from "@/i18n/config";

export const DEFAULT_HOUR = 10; // pickup/return time used for date-only searches

export type DateSearch =
  | { kind: "none" }
  | { kind: "invalid"; reason: "format" | "past" | "order" | "too_long" }
  | { kind: "ok"; from: string; to: string; startIso: string; endIso: string; days: number };

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function atCompanyTime(day: string): TZDate | null {
  const m = ISO_DAY.exec(day);
  if (!m) return null;
  const date = new TZDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]), DEFAULT_HOUR, 0, 0, COMPANY_TIMEZONE);
  // Reject impossible dates such as 2027-02-31 (rolled over by Date)
  return date.getDate() === Number(m[3]) ? date : null;
}

/** Today in Casablanca as YYYY-MM-DD. */
export function companyToday(now = new Date()): string {
  const d = new TZDate(now, COMPANY_TIMEZONE);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Parse ?from=YYYY-MM-DD&to=YYYY-MM-DD from the URL (untrusted input). */
export function parseDateSearch(from: unknown, to: unknown, now = new Date(), maxDays = 90): DateSearch {
  if (!from && !to) return { kind: "none" };
  if (typeof from !== "string" || typeof to !== "string") return { kind: "invalid", reason: "format" };
  const start = atCompanyTime(from);
  const end = atCompanyTime(to);
  if (!start || !end) return { kind: "invalid", reason: "format" };
  if (from < companyToday(now)) return { kind: "invalid", reason: "past" };
  if (end <= start) return { kind: "invalid", reason: "order" };
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (days > maxDays) return { kind: "invalid", reason: "too_long" };
  return { kind: "ok", from, to, startIso: start.toISOString(), endIso: end.toISOString(), days };
}
