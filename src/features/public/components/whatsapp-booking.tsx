"use client";

import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { estimateRental, shortDay } from "../whatsapp-quote";

export type WhatsAppBookingLabels = {
  from: string;
  to: string;
  button: string;
  /** "{days} jours · {total}" */
  summary: string;
  deposit: string;
  invalid: string;
  hint: string;
  /** Message templates, in the site's language. */
  messageDates: string;
  messageNoDates: string;
};

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
}

/**
 * "Réserver sur WhatsApp": the visitor picks dates, sees the number of days and
 * the estimated total, and WhatsApp opens with a ready-made message in the
 * site's language (vehicle, dates, days, total, deposit). Prices are estimates;
 * the agency confirms. Amounts arrive pre-formatted from the server (DH).
 */
export function WhatsAppBooking({
  phone,
  vehicle,
  dailyRate,
  longRental,
  discounts,
  depositText,
  today,
  initialFrom,
  initialTo,
  formatTotal,
  labels,
  compact = false,
}: {
  phone: string;
  vehicle: string;
  dailyRate: number;
  longRental: { minDays: number; dailyRate: number } | null;
  discounts: { minDays: number; percent: number }[];
  depositText: string;
  today: string;
  initialFrom?: string;
  initialTo?: string;
  /** Number → "1 050 DH" in the site's language (same rule as the server). */
  formatTotal: "fr" | "ar" | "en";
  labels: WhatsAppBookingLabels;
  compact?: boolean;
}) {
  const [from, setFrom] = useState(initialFrom ?? "");
  const [to, setTo] = useState(initialTo ?? "");
  const estimate = useMemo(
    () => estimateRental({ from, to, today, dailyRate, longRental, discounts }),
    [from, to, today, dailyRate, longRental, discounts],
  );
  const money = (n: number) => {
    const s = new Intl.NumberFormat(formatTotal === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 0 }).format(n);
    return formatTotal === "ar" ? `${s} درهم` : `${s} DH`;
  };

  const message = estimate.ok
    ? fill(labels.messageDates, {
        vehicle,
        from: shortDay(from),
        to: shortDay(to),
        days: estimate.days,
        total: money(estimate.total),
        deposit: depositText,
      })
    : fill(labels.messageNoDates, { vehicle, deposit: depositText });
  const href = `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
  const invalid = from && to && !estimate.ok;

  return (
    <div className={cn("flex flex-col gap-3", compact && "gap-2")}>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <CalendarDays aria-hidden className="size-3.5 text-gold-700" />
            {labels.from}
          </span>
          <input
            type="date"
            dir="ltr"
            min={today}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (to && e.target.value >= to) setTo("");
            }}
            className="h-11 w-full rounded-[var(--radius-control)] border border-slate-300 bg-white px-2 text-sm text-ink focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/30"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <CalendarDays aria-hidden className="size-3.5 text-gold-700" />
            {labels.to}
          </span>
          <input
            type="date"
            dir="ltr"
            min={from || today}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-11 w-full rounded-[var(--radius-control)] border border-slate-300 bg-white px-2 text-sm text-ink focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/30"
          />
        </label>
      </div>

      <div aria-live="polite" className="min-h-10 rounded-[var(--radius-control)] bg-slate-50 px-3 py-2 text-sm">
        {estimate.ok ? (
          <>
            <p className="font-semibold text-ink tabular">
              {fill(labels.summary, { days: estimate.days, total: money(estimate.total) })}
            </p>
            <p className="text-xs text-slate-500">{labels.deposit}</p>
          </>
        ) : invalid ? (
          <p className="text-amber-800">{labels.invalid}</p>
        ) : (
          <p className="text-slate-500">{labels.hint}</p>
        )}
      </div>

      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "lg", className: "sheen w-full" })}>
        <WhatsAppIcon />
        {labels.button}
      </a>
    </div>
  );
}
