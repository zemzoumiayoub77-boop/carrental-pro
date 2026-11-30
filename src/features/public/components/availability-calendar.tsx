import { intlLocale, COMPANY_TIMEZONE, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import type { CalendarMonth } from "../calendar";

/** Server-rendered month grids. Colour + legend + accessible labels. */
export function AvailabilityCalendar({
  months,
  locale,
  labels,
}: {
  months: CalendarMonth[];
  locale: Locale;
  labels: { free: string; busy: string; past: string };
}) {
  const monthName = new Intl.DateTimeFormat(intlLocale[locale], { month: "long", year: "numeric", timeZone: COMPANY_TIMEZONE });
  // Monday-first weekday initials (2024-01-01 was a Monday)
  const weekday = new Intl.DateTimeFormat(intlLocale[locale], { weekday: "narrow", timeZone: "UTC" });
  const weekdays = Array.from({ length: 7 }, (_, i) => weekday.format(new Date(Date.UTC(2024, 0, 1 + i))));
  const style = {
    free: "bg-emerald-50 text-emerald-900",
    busy: "bg-red-50 text-red-400 line-through",
    past: "text-slate-300",
  } as const;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-6 sm:grid-cols-2">
        {months.map((m) => (
          <div key={`${m.year}-${m.month}`}>
            <p className="mb-2 text-sm font-semibold capitalize text-slate-900">
              {monthName.format(new Date(Date.UTC(m.year, m.month, 15)))}
            </p>
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {weekdays.map((w, i) => (
                <span key={i} aria-hidden className="py-1 font-medium text-slate-500">
                  {w}
                </span>
              ))}
              {m.days.map((d, i) =>
                d ? (
                  <span
                    key={d.iso}
                    className={cn("rounded-md py-1.5 tabular", style[d.state])}
                    title={labels[d.state]}
                    aria-label={`${d.day} — ${labels[d.state]}`}
                  >
                    {d.day}
                  </span>
                ) : (
                  <span key={`pad-${i}`} aria-hidden />
                ),
              )}
            </div>
          </div>
        ))}
      </div>
      <ul className="flex flex-wrap gap-4 text-xs text-slate-600">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded bg-emerald-100 ring-1 ring-emerald-200" />
          {labels.free}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded bg-red-100 ring-1 ring-red-200" />
          {labels.busy}
        </li>
      </ul>
    </div>
  );
}
