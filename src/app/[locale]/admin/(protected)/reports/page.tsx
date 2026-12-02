import { Suspense } from "react";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { companyParts } from "@/lib/datetime";
import { formatDate, formatDateTime, formatMoney, formatPlate, localized } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { getFinancialReport, listDepositsHeld } from "@/features/finance/queries";
import { periodSchema, resolvePeriod } from "@/features/finance/schemas";
import { getCompany } from "@/features/public/queries";
import { PrintButton } from "@/features/payments/components/payment-forms";
import { PAYMENT_METHODS } from "@/features/payments/schemas";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";
import { Logo } from "@/components/layout/logo";

export default function ReportsPage({ searchParams }: PageProps<"/[locale]/admin/reports">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

/** First and last day of the month that is `offset` months from `day`. */
function monthBounds(day: string, offset: number) {
  const d = new Date(`${day.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + offset);
  const first = d.toISOString().slice(0, 10);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return { from: first, to: d.toISOString().slice(0, 10) };
}

async function Reports({ searchParams }: { searchParams: PageProps<"/[locale]/admin/reports">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;

  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const now = new Date().toISOString();
  const today = companyParts(now).date;
  const { from, to } = resolvePeriod(periodSchema.parse(raw), today);
  const [r, deposits, company] = await Promise.all([getFinancialReport(from, to), listDepositsHeld(), getCompany()]);

  const money = (n: number) => formatMoney(n, locale);
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, locale, { day: "numeric", month: "short", year: "numeric" });
  const monthLabel = (d: string) => formatDate(`${d}T12:00:00Z`, locale, { month: "long", year: "numeric" });
  const base = `/${locale}/admin/reports`;
  const qs = (p: { from: string; to: string }) => `?from=${p.from}&to=${p.to}`;
  const presets = [
    { label: t("finance.reports.thisMonth"), ...monthBounds(today, 0) },
    { label: t("finance.reports.lastMonth"), ...monthBounds(today, -1) },
    { label: t("finance.reports.thisYear"), from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` },
  ];
  const maxMonth = Math.max(1, ...r.monthly.flatMap((m) => [m.revenueMad, m.expensesMad]));
  const maxCategory = Math.max(1, ...r.byCategory.map((c) => c.amountMad));

  const kpis = [
    { label: t("finance.reports.revenue"), value: r.revenueMad, strong: true },
    { label: t("finance.reports.expenses"), value: r.expensesMad },
    { label: t("finance.reports.profit"), value: r.profitMad, tone: r.profitMad < 0 ? "neg" : "pos" },
    { label: t("finance.reports.booked"), value: r.bookedMad, sub: t("finance.reports.bookings", { count: r.bookings, days: r.rentalDays }) },
    { label: t("finance.reports.depositsIn"), value: r.depositsInMad },
    { label: t("finance.reports.depositsOut"), value: r.depositsOutMad },
    { label: t("finance.reports.depositsHeld"), value: r.depositsHeldMad },
    { label: t("finance.reports.toCollect"), value: r.toCollectMad },
  ] as const;

  return (
    <div className="flex flex-col gap-5 print:gap-4 print:text-[11px]">
      {/* Printed header (PDF) */}
      <header className="hidden items-start justify-between gap-6 border-b-2 border-gold-500 pb-4 print:flex">
        <div>
          <Logo variant="ink" className="h-12" />
          <p className="mt-2 text-xs text-slate-600">
            {localized(company.address, locale)} · <bdi dir="ltr">{formatPhone(company.phone)}</bdi>
          </p>
        </div>
        <div className="text-end">
          <p className="font-display text-xl font-semibold text-ink">{t("finance.reports.title")}</p>
          <p className="text-sm text-slate-700">{t("finance.reports.period", { from: day(from), to: day(to) })}</p>
          <p className="text-xs text-slate-500">{t("finance.reports.generatedAt", { date: formatDateTime(now, locale), name: staff.fullName })}</p>
        </div>
      </header>

      <div className="print:hidden">
        <PageHeader
          title={t("finance.reports.title")}
          description={t("finance.reports.subtitle")}
          actions={
            <>
              <a href={`${base}/export${qs({ from, to })}`} className={buttonVariants({ variant: "secondary" })} download>
                <FileSpreadsheet aria-hidden />
                {t("finance.reports.exportExcel")}
              </a>
              <PrintButton label={t("finance.reports.exportPdf")} />
            </>
          }
        />
        <p className="mt-2 text-xs text-muted">{t("finance.reports.printHint")}</p>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 print:hidden">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("finance.reports.from")}
          <Input type="date" name="from" dir="ltr" defaultValue={from} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("finance.reports.to")}
          <Input type="date" name="to" dir="ltr" defaultValue={to} />
        </label>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("finance.reports.apply")}
        </button>
        <div className="flex flex-wrap gap-2 sm:ms-auto">
          {presets.map((p) => (
            <Link
              key={p.label}
              href={`${base}${qs(p)}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                p.from === from && p.to === to ? "border-gold-500 bg-gold-50 font-semibold text-gold-800" : "border-slate-200 text-slate-700 hover:border-gold-300",
              )}
            >
              {p.label}
            </Link>
          ))}
        </div>
      </form>

      <p className="text-sm font-medium text-slate-700 print:hidden">{t("finance.reports.period", { from: day(from), to: day(to) })}</p>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:grid-cols-4 print:gap-2">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={cn(
              "rounded-[var(--radius-card)] border px-4 py-3 print:break-inside-avoid",
              "strong" in k && k.strong ? "border-ink bg-ink text-white print:bg-white print:text-ink" : "border-slate-200 bg-white",
            )}
          >
            <dt className={cn("text-xs", "strong" in k && k.strong ? "text-white/70 print:text-slate-600" : "text-muted")}>{k.label}</dt>
            <dd
              className={cn(
                "font-display text-xl font-semibold tabular",
                "strong" in k && k.strong && "text-gold-400 print:text-ink",
                "tone" in k && k.tone === "neg" && "text-red-700",
                "tone" in k && k.tone === "pos" && "text-emerald-700",
              )}
            >
              {money(k.value)}
            </dd>
            {"sub" in k && <dd className="text-xs text-muted">{k.sub}</dd>}
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">{t("finance.reports.cashNote")}</p>

      <div className="grid gap-5 lg:grid-cols-2 print:grid-cols-2">
        <Card className="print:break-inside-avoid">
          <CardContent className="p-4 sm:p-5">
            <h2 className="font-semibold text-ink">{t("finance.reports.monthlyTitle")}</h2>
            <table className="mt-3 w-full text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="py-1 text-start font-medium">{t("finance.reports.month")}</th>
                  <th scope="col" className="py-1 text-end font-medium">{t("finance.reports.revenue")}</th>
                  <th scope="col" className="py-1 text-end font-medium">{t("finance.reports.expenses")}</th>
                  <th scope="col" className="py-1 text-end font-medium">{t("finance.reports.profit")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {r.monthly.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2 pe-2">
                      <span className="capitalize">{monthLabel(m.month)}</span>
                      <span aria-hidden className="mt-1 flex flex-col gap-0.5">
                        <span className="animate-grow-x h-1.5 rounded-full bg-gold-500" style={{ width: `${(m.revenueMad / maxMonth) * 100}%` }} />
                        <span className="animate-grow-x h-1.5 rounded-full bg-slate-400" style={{ width: `${(m.expensesMad / maxMonth) * 100}%` }} />
                      </span>
                    </td>
                    <td className="py-2 text-end tabular">{money(m.revenueMad)}</td>
                    <td className="py-2 text-end tabular">{money(m.expensesMad)}</td>
                    <td className={cn("py-2 text-end font-semibold tabular", m.profitMad < 0 ? "text-red-700" : "text-ink")}>{money(m.profitMad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 flex gap-4 text-xs text-muted print:hidden">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-gold-500" />{t("finance.reports.revenue")}</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-slate-400" />{t("finance.reports.expenses")}</span>
            </p>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-5">
          <Card className="print:break-inside-avoid">
            <CardContent className="p-4 sm:p-5">
              <h2 className="font-semibold text-ink">{t("finance.reports.byCategoryTitle")}</h2>
              {r.byCategory.length === 0 ? (
                <p className="mt-3 text-sm text-muted">{t("finance.reports.noData")}</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2.5 text-sm">
                  {r.byCategory.map((c) => (
                    <li key={c.category}>
                      <div className="flex justify-between gap-3">
                        <span>{t(`finance.categories.${c.category}`)} <span className="text-muted">({c.count})</span></span>
                        <span className="font-semibold tabular">{money(c.amountMad)}</span>
                      </div>
                      <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-slate-100">
                        <span className="animate-grow-x block h-full rounded-full bg-gold-500" style={{ width: `${(c.amountMad / maxCategory) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="print:break-inside-avoid">
            <CardContent className="p-4 sm:p-5">
              <h2 className="font-semibold text-ink">{t("finance.reports.byMethodTitle")}</h2>
              <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                {PAYMENT_METHODS.filter((m) => r.byMethod[m] !== undefined).map((m) => (
                  <li key={m} className="rounded-full border border-slate-200 px-3 py-1 text-slate-700">
                    {t(`payments.methods.${m}`)} : <span className="font-semibold text-ink tabular">{money(r.byMethod[m] ?? 0)}</span>
                  </li>
                ))}
                {Object.keys(r.byMethod).length === 0 && <li className="text-muted">{t("finance.reports.noData")}</li>}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <h2 className="font-semibold text-ink">{t("finance.reports.byVehicleTitle")}</h2>
          {r.byVehicle.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{t("finance.reports.noData")}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="border-b border-slate-200 text-xs text-muted">
                  <tr>
                    <th scope="col" className="py-2 text-start font-medium">{t("finance.reports.vehicle")}</th>
                    <th scope="col" className="py-2 text-end font-medium">{t("finance.reports.days")}</th>
                    <th scope="col" className="py-2 text-end font-medium">{t("finance.reports.revenue")}</th>
                    <th scope="col" className="py-2 text-end font-medium">{t("finance.reports.expenses")}</th>
                    <th scope="col" className="py-2 text-end font-medium">{t("finance.reports.profit")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {r.byVehicle.map((v) => (
                    <tr key={v.vehicleId} className="print:break-inside-avoid">
                      <td className="py-2 pe-2">
                        <Link href={`/${locale}/admin/vehicles/${v.vehicleId}`} className="font-medium text-ink hover:text-gold-700">
                          {v.label}
                        </Link>
                        <span className="block text-xs text-muted"><bdi dir="ltr">{formatPlate(v.plate)}</bdi></span>
                      </td>
                      <td className="py-2 text-end tabular">{v.rentalDays}</td>
                      <td className="py-2 text-end tabular">{money(v.revenueMad)}</td>
                      <td className="py-2 text-end tabular">{money(v.expensesMad)}</td>
                      <td className={cn("py-2 text-end font-semibold tabular", v.profitMad < 0 ? "text-red-700" : "text-ink")}>{money(v.profitMad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="print:break-before-page">
        <CardContent className="p-4 sm:p-5">
          <h2 className="font-semibold text-ink">{t("finance.reports.depositsTitle")}</h2>
          <p className="mt-1 text-xs text-muted">{t("finance.reports.depositsHint")}</p>
          {deposits.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{t("finance.reports.depositsEmpty")}</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {deposits.map((d) => {
                const due = d.endAt < now && (d.status === "completed" || d.status === "cancelled" || d.status === "no_show");
                return (
                  <li key={d.reservationId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 print:break-inside-avoid">
                    <Link href={`/${locale}/admin/reservations/${d.reservationId}#payments`} className="font-semibold text-ink hover:text-gold-700">
                      <bdi dir="ltr">{d.reference}</bdi>
                    </Link>
                    <span className="min-w-0 flex-1">
                      {d.customerName} · <bdi dir="ltr">{formatPhone(d.customerPhone)}</bdi>
                      <span className="block text-xs text-muted">
                        {d.vehicleLabel} · {t(`status.${d.status}`)} · {formatDateTime(d.endAt, locale)}
                      </span>
                    </span>
                    {due && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">{t("finance.reports.toReturn")}</span>}
                    <span className="font-semibold tabular">{money(d.heldMad)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
