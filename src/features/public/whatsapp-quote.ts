/**
 * Estimate shown before opening WhatsApp (the agency confirms the final price).
 * Same rules as the database quote: a vehicle's long-rental price replaces the
 * daily price from its minimum duration; otherwise the best duration discount
 * applies. Seasonal prices and pickup fees are not included (shown as "≈").
 */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** "2026-12-12" → "12/12" (Moroccan day/month). */
export function shortDay(iso: string): string {
  return ISO_DAY.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso;
}

export type RentalEstimate = { ok: true; days: number; dailyRate: number; total: number } | { ok: false };

export function estimateRental({
  from,
  to,
  today,
  dailyRate,
  longRental,
  discounts,
  maxDays = 90,
}: {
  from: string;
  to: string;
  today: string;
  dailyRate: number;
  longRental: { minDays: number; dailyRate: number } | null;
  discounts: { minDays: number; percent: number }[];
  maxDays?: number;
}): RentalEstimate {
  if (!ISO_DAY.test(from) || !ISO_DAY.test(to) || from < today) return { ok: false };
  const days = daysBetween(from, to);
  if (days < 1 || days > maxDays) return { ok: false };
  if (longRental && days >= longRental.minDays) {
    return { ok: true, days, dailyRate: longRental.dailyRate, total: Math.round(days * longRental.dailyRate) };
  }
  const pct = discounts.filter((d) => d.minDays <= days).sort((a, b) => b.minDays - a.minDays)[0]?.percent ?? 0;
  const total = Math.round(days * dailyRate * (1 - pct / 100));
  return { ok: true, days, dailyRate, total };
}
