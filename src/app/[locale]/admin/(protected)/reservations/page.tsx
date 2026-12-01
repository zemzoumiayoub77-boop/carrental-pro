import { Suspense } from "react";
import Link from "next/link";
import { ClipboardList, Plus, Search, UserX } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { countByStatus, listReservations, RESERVATION_STATUSES } from "@/features/reservations/queries";
import type { ReservationStatus } from "@/types/database";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { getPaymentStatuses } from "@/features/payments/queries";
import { PaymentStatusBadge } from "@/features/payments/components/payment-status-badge";

export default function ReservationsPage({ searchParams }: PageProps<"/[locale]/admin/reservations">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reservations searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Reservations({ searchParams }: { searchParams: PageProps<"/[locale]/admin/reservations">["searchParams"] }) {
  await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const status = (RESERVATION_STATUSES as string[]).includes(one(params.status) ?? "")
    ? (one(params.status) as ReservationStatus)
    : undefined;
  const q = one(params.q);
  const page = Math.max(1, Number(one(params.page)) || 1);
  const [{ rows, total, pageSize }, counts] = await Promise.all([listReservations({ status, q, page }), countByStatus()]);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  // Payment status only matters once a booking is agreed.
  const payable = new Set<ReservationStatus>(["confirmed", "active", "completed"]);
  const paymentStatuses = await getPaymentStatuses(rows.filter((r) => payable.has(r.status)).map((r) => r.id));
  const paymentBadge = (id: string) => {
    const ps = paymentStatuses.get(id);
    return ps ? <PaymentStatusBadge status={ps} label={t(`payments.status.${ps}`)} /> : null;
  };
  const base = `/${locale}/admin/reservations`;
  const href = (s?: string, p?: number) => {
    const qs = new URLSearchParams();
    if (s) qs.set("status", s);
    if (q) qs.set("q", q);
    if (p && p > 1) qs.set("page", String(p));
    const str = qs.toString();
    return str ? `${base}?${str}` : base;
  };
  const tabs: { key?: ReservationStatus; label: string; count: number }[] = [
    { label: t("reservations.all"), count: counts.all },
    ...RESERVATION_STATUSES.map((s) => ({ key: s, label: t(`status.${s}`), count: counts[s] })),
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("reservations.title")}
        description={t("reservations.subtitle")}
        actions={
          <Link href={`${base}/new`} className={buttonVariants()}>
            <Plus aria-hidden />
            {t("reservations.new")}
          </Link>
        }
      />

      <nav aria-label={t("reservations.columns.status")} className="-mx-1 flex gap-1 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const active = tab.key === status;
          return (
            <Link
              key={tab.key ?? "all"}
              href={href(tab.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                active ? "border-ink bg-ink text-white" : "border-slate-200 bg-white text-slate-700 hover:border-gold-300",
              )}
            >
              {tab.label}
              <span className={cn("rounded-full px-1.5 text-xs tabular", active ? "bg-gold-500 text-ink" : "bg-mist text-slate-600")}>
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>

      <form role="search" className="flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <label className="sr-only" htmlFor="q">
          {t("reservations.search")}
        </label>
        <div className="relative flex-1">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input id="q" name="q" defaultValue={q} placeholder={t("reservations.search")} className="ps-9" />
        </div>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("reservations.searchButton")}
        </button>
      </form>

      <p className="text-sm text-muted">{t("reservations.count", { count: total })}</p>

      {rows.length === 0 ? (
        <EmptyState icon={<ClipboardList aria-hidden className="size-5" />} title={t("reservations.empty")} />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          {/* Desktop table */}
          <table className="hidden w-full text-sm xl:table">
            <thead className="border-b border-slate-200 bg-mist text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {(["reference", "customer", "vehicle", "dates", "total", "source", "status", "created"] as const).map((c) => (
                  <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 text-start">
                    {t(`reservations.columns.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-gold-50/40">
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link href={`${base}/${r.id}`} className="font-semibold text-ink hover:text-gold-700">
                      <bdi dir="ltr">{r.reference}</bdi>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <p className="flex items-center gap-1.5 font-medium text-ink">
                      {r.customerBlacklisted && <UserX aria-label={t("customers.blacklisted")} className="size-4 text-red-600" />}
                      {r.customerName}
                    </p>
                    <bdi dir="ltr" className="whitespace-nowrap text-xs text-muted">{formatPhone(r.customerPhone)}</bdi>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.vehicle}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {formatDate(r.startAt, locale)} – {formatDate(r.endAt, locale)}
                    <span className="block text-xs text-muted">{t("admin.dashboard.days", { count: r.days })}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <p className="font-semibold text-ink tabular">{formatMoney(r.totalMad, locale)}</p>
                    {paymentBadge(r.id)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{t(`sources.${r.source}`)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{formatDateTime(r.createdAt, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile cards */}
          <ul className="divide-y divide-slate-100 xl:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`${base}/${r.id}`} className="flex flex-col gap-1.5 p-4 hover:bg-gold-50/40">
                  <div className="flex items-center justify-between gap-2">
                    <bdi dir="ltr" className="font-semibold text-ink">{r.reference}</bdi>
                    <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
                  </div>
                  <p className="text-sm font-medium text-ink">
                    {r.customerName} · <bdi dir="ltr" className="whitespace-nowrap font-normal text-muted">{formatPhone(r.customerPhone)}</bdi>
                  </p>
                  <p className="text-sm text-slate-600">
                    {r.vehicle} · {formatDate(r.startAt, locale)} – {formatDate(r.endAt, locale)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink tabular">{formatMoney(r.totalMad, locale)}</p>
                    {paymentBadge(r.id)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label={t("reservations.page", { page, pages })}>
          {page > 1 ? (
            <Link href={href(status, page - 1)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              {t("reservations.previous")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">{t("reservations.page", { page, pages })}</span>
          {page < pages ? (
            <Link href={href(status, page + 1)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              {t("reservations.nextPage")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
