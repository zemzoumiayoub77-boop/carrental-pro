import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Wrench } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { companyToday } from "@/features/public/search";
import { getCalendar, type CalendarEvent } from "@/features/reservations/queries";
import { calendarRange, eventColumns, type CalendarView } from "@/features/reservations/calendar-range";
import { listVehicleOptions } from "@/features/fleet/catalogue/queries";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function CalendarPage({ searchParams }: PageProps<"/[locale]/admin/calendar">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const eventStyle = (e: CalendarEvent) => {
  if (e.kind === "pending") return "border border-dashed border-amber-500 bg-amber-50 text-amber-900";
  if (e.kind === "maintenance" || e.kind === "other")
    return "bg-[repeating-linear-gradient(135deg,#e2e2e2_0_6px,#f5f5f5_6px_12px)] text-slate-700 ring-1 ring-inset ring-slate-300";
  if (e.status === "active") return "bg-ink text-gold-300";
  return "bg-gold-500 text-ink";
};

async function Calendar({ searchParams }: { searchParams: PageProps<"/[locale]/admin/calendar">["searchParams"] }) {
  await requireStaff();
  await connection();
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const view: CalendarView = one(params.view) === "week" ? "week" : "month";
  const today = companyToday();
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(one(params.date) ?? "") ? one(params.date)! : today;
  const vehicleId = /^[0-9a-f-]{36}$/i.test(one(params.vehicle) ?? "") ? one(params.vehicle) : undefined;
  const range = calendarRange(view, anchor);
  const [{ vehicles, events }, options] = await Promise.all([
    getCalendar(range.fromIso, range.toIso, vehicleId),
    listVehicleOptions(),
  ]);
  const base = `/${locale}/admin/calendar`;
  const link = (over: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    const merged = { view, date: anchor, vehicle: vehicleId, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) qs.set(k, v);
    return `${base}?${qs}`;
  };
  const days = range.days;
  const dayWidth = view === "week" ? "minmax(7rem,1fr)" : "minmax(2.25rem,1fr)";
  const gridTemplate = `12rem repeat(${days.length}, ${dayWidth})`;
  const title =
    view === "week"
      ? `${formatDate(`${days[0]}T12:00:00Z`, locale, { day: "numeric", month: "short" })} – ${formatDate(`${days.at(-1)}T12:00:00Z`, locale, { day: "numeric", month: "short", year: "numeric" })}`
      : formatDate(`${days[0]}T12:00:00Z`, locale, { month: "long", year: "numeric" });

  const legend = [
    { label: t("calendar.legend.booking"), className: "bg-gold-500" },
    { label: t("calendar.legend.active"), className: "bg-ink" },
    { label: t("calendar.legend.pending"), className: "border border-dashed border-amber-500 bg-amber-50" },
    { label: t("calendar.legend.maintenance"), className: "bg-[repeating-linear-gradient(135deg,#e2e2e2_0_4px,#f5f5f5_4px_8px)] ring-1 ring-slate-300" },
    { label: t("calendar.legend.free"), className: "bg-white ring-1 ring-slate-200" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("calendar.title")}
        description={t("calendar.subtitle")}
        actions={
          <Link href={`/${locale}/admin/maintenance`} className={buttonVariants({ variant: "secondary" })}>
            <Wrench aria-hidden />
            {t("admin.nav.maintenance")}
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-[var(--radius-control)] border border-slate-200 bg-white p-1">
          {(["month", "week"] as const).map((v) => (
            <Link
              key={v}
              href={link({ view: v })}
              aria-current={view === v ? "page" : undefined}
              className={cn("rounded px-3 py-1.5 text-sm font-medium", view === v ? "bg-ink text-white" : "text-slate-600 hover:text-ink")}
            >
              {t(`calendar.${v}`)}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Link href={link({ date: range.prev })} aria-label={t("calendar.previous")} className={buttonVariants({ variant: "secondary", size: "icon" })}>
            <ChevronLeft aria-hidden className="rtl:-scale-x-100" />
          </Link>
          <Link href={link({ date: today })} className={buttonVariants({ variant: "secondary" })}>
            {t("calendar.today")}
          </Link>
          <Link href={link({ date: range.next })} aria-label={t("calendar.next")} className={buttonVariants({ variant: "secondary", size: "icon" })}>
            <ChevronRight aria-hidden className="rtl:-scale-x-100" />
          </Link>
        </div>
        <p className="font-display text-lg font-semibold capitalize text-ink">{title}</p>
        <form className="ms-auto flex w-full min-w-0 gap-2 sm:w-auto">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="date" value={anchor} />
          <Select name="vehicle" defaultValue={vehicleId ?? ""} aria-label={t("calendar.allVehicles")} className="min-w-0 flex-1 sm:w-56 sm:flex-none">
            <option value="">{t("calendar.allVehicles")}</option>
            {options.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
          <button type="submit" className={buttonVariants({ variant: "secondary" })}>
            {t("fleet.vehicles.filter")}
          </button>
        </form>
      </div>

      <ul className="flex flex-wrap gap-4 text-xs text-slate-600">
        {legend.map((l) => (
          <li key={l.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("h-3 w-5 rounded-sm", l.className)} />
            {l.label}
          </li>
        ))}
      </ul>

      {vehicles.length === 0 ? (
        <p className="text-sm text-muted">{t("calendar.empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-slate-200 bg-white">
          <div className="min-w-max" style={{ display: "grid", gridTemplateColumns: gridTemplate }}>
            {/* Header row */}
            <div className="sticky start-0 z-10 border-b border-e border-slate-200 bg-mist" />
            {days.map((d) => {
              const weekend = [0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay());
              return (
                <div
                  key={d}
                  className={cn(
                    "border-b border-slate-200 px-1 py-2 text-center text-[11px] leading-tight",
                    d === today ? "bg-gold-500 font-semibold text-ink" : weekend ? "bg-mist text-slate-500" : "bg-mist text-slate-600",
                  )}
                >
                  <span className="block uppercase">{formatDate(`${d}T12:00:00Z`, locale, { weekday: "narrow" })}</span>
                  <span className="block font-semibold tabular">{Number(d.slice(8))}</span>
                </div>
              );
            })}

            {/* One row per vehicle: confirmed bookings & blocks, then pending requests underneath */}
            {vehicles.map((v) => {
              const mine = events.filter((e) => e.vehicleId === v.id);
              const lanes = [mine.filter((e) => e.kind !== "pending"), mine.filter((e) => e.kind === "pending")];
              return (
                <div key={v.id} className="contents">
                  <div className="sticky start-0 z-10 flex flex-col justify-center border-b border-e border-slate-200 bg-white px-3 py-2">
                    <span className="truncate text-sm font-medium text-ink">{v.name}</span>
                    <span className="flex items-center gap-1.5 text-[11px] text-muted">
                      <bdi dir="ltr">{v.plate}</bdi>
                      {v.inMaintenance && <span className="rounded bg-slate-200 px-1 text-slate-700">{t("calendar.maintenanceBadge")}</span>}
                    </span>
                  </div>
                  <div
                    className="relative border-b border-slate-200 py-1.5"
                    style={{ gridColumn: `2 / span ${days.length}`, display: "grid", gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))`, gridAutoRows: "1.5rem", rowGap: "0.25rem" }}
                  >
                    {days.map((d, i) => (
                      <span
                        key={d}
                        aria-hidden
                        className={cn("pointer-events-none border-e border-slate-100", d === today && "bg-gold-50")}
                        style={{ gridColumn: i + 1, gridRow: "1 / span 2" }}
                      />
                    ))}
                    {lanes.map((lane, laneIndex) =>
                      lane.map((e) => {
                        const cols = eventColumns(days, e.start, e.end);
                        if (!cols) return null;
                        const href = e.reservationId
                          ? `/${locale}/admin/reservations/${e.reservationId}`
                          : `/${locale}/admin/maintenance?edit=${e.id}`;
                        return (
                          <Link
                            key={`${e.kind}-${e.id}`}
                            href={href}
                            title={`${e.label} · ${formatDate(e.start, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} → ${formatDate(e.end, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
                            className={cn(
                              "z-[1] mx-px flex items-center overflow-hidden whitespace-nowrap rounded px-1.5 text-[11px] font-medium transition-opacity hover:opacity-85",
                              cols.clippedStart && "rounded-s-none",
                              cols.clippedEnd && "rounded-e-none",
                              eventStyle(e),
                            )}
                            style={{ gridColumn: `${cols.start} / ${cols.end}`, gridRow: laneIndex + 1 }}
                          >
                            {e.label}
                          </Link>
                        );
                      }),
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
