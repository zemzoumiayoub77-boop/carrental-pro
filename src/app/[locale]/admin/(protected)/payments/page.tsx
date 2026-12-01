import { Suspense } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { defaultPeriod, listPayments } from "@/features/payments/queries";
import { PAYMENT_KINDS, PAYMENT_METHODS, paymentFiltersSchema } from "@/features/payments/schemas";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";
import { Pager } from "@/components/shared/pager";

export default function PaymentsPage({ searchParams }: PageProps<"/[locale]/admin/payments">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Payments searchParams={searchParams} />
    </Suspense>
  );
}

async function Payments({ searchParams }: { searchParams: PageProps<"/[locale]/admin/payments">["searchParams"] }) {
  await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const raw = await searchParams;
  const filters = paymentFiltersSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const period = defaultPeriod(new Date().toISOString());
  let from = filters.from ?? period.from;
  let to = filters.to ?? period.to;
  if (from > to) [from, to] = [to, from];
  const data = await listPayments({ ...filters, from, to });
  const money = (n: number) => formatMoney(n, locale);
  const base = `/${locale}/admin/payments`;
  const href = (page: number) => {
    const qs = new URLSearchParams({ from, to });
    if (filters.method) qs.set("method", filters.method);
    if (filters.kind) qs.set("kind", filters.kind);
    if (filters.voided) qs.set("voided", "1");
    if (page > 1) qs.set("page", String(page));
    return `${base}?${qs}`;
  };
  const outgoing = (k: string) => k === "refund" || k === "deposit_refund";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("payments.title")} description={t("payments.subtitle")} />

      <form className="grid gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("payments.filters.from")}
          <Input type="date" name="from" dir="ltr" defaultValue={from} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("payments.filters.to")}
          <Input type="date" name="to" dir="ltr" defaultValue={to} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("payments.filters.method")}
          <Select name="method" defaultValue={filters.method ?? ""}>
            <option value="">{t("payments.filters.all")}</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`payments.methods.${m}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("payments.filters.kind")}
          <Select name="kind" defaultValue={filters.kind ?? ""}>
            <option value="">{t("payments.filters.all")}</option>
            {PAYMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`payments.kinds.${k}`)}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" name="voided" value="1" defaultChecked={!!filters.voided} className="size-4 accent-gold-600" />
            {t("payments.filters.showVoided")}
          </label>
          <button type="submit" className={buttonVariants({ variant: "secondary" })}>
            {t("payments.filters.apply")}
          </button>
        </div>
      </form>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-ink">{t("payments.totalsTitle")}</h2>
            <p className="text-sm text-muted">{t("payments.count", { count: data.totals.count })}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <div className="col-span-2 rounded-[var(--radius-control)] bg-ink px-4 py-3 text-white lg:col-span-1">
              <dt className="text-xs text-white/70">{t("payments.net")}</dt>
              <dd className="font-display text-2xl font-semibold text-gold-400 tabular">{money(data.totals.netMad)}</dd>
            </div>
            <div className="rounded-[var(--radius-control)] bg-mist px-4 py-3">
              <dt className="text-xs text-muted">{t("payments.depositsIn")}</dt>
              <dd className="font-semibold text-ink tabular">{money(data.totals.depositsInMad)}</dd>
            </div>
            <div className="rounded-[var(--radius-control)] bg-mist px-4 py-3">
              <dt className="text-xs text-muted">{t("payments.depositsOut")}</dt>
              <dd className="font-semibold text-ink tabular">{money(data.totals.depositsOutMad)}</dd>
            </div>
          </dl>
          <ul className="flex flex-wrap gap-2 text-sm">
            {PAYMENT_METHODS.filter((m) => data.totals.byMethod[m] !== undefined).map((m) => (
              <li key={m} className="rounded-full border border-slate-200 px-3 py-1 text-slate-700">
                {t(`payments.methods.${m}`)} : <span className="font-semibold text-ink tabular">{money(data.totals.byMethod[m] ?? 0)}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {data.rows.length === 0 ? (
        <EmptyState icon={<Wallet aria-hidden className="size-5" />} title={t("payments.empty")} />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          <table className="hidden w-full text-sm lg:table">
            <thead className="border-b border-slate-200 bg-mist text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {(["date", "receipt", "reservation", "customer", "kind", "method", "by", "amount"] as const).map((c) => (
                  <th key={c} scope="col" className={cn("whitespace-nowrap px-4 py-3 text-start", c === "amount" && "text-end")}>
                    {t(`payments.columns.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((p) => (
                <tr key={p.id} className={cn("hover:bg-gold-50/40", p.voidedAt && "bg-slate-50 text-muted")}>
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(p.receivedAt, locale)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link href={`${base}/${p.id}/receipt`} className="font-medium text-gold-700 hover:underline">
                      <bdi dir="ltr">{p.receiptNumber}</bdi>
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link href={`/${locale}/admin/reservations/${p.reservationId}#payments`} className="font-semibold text-ink hover:text-gold-700">
                      <bdi dir="ltr">{p.reservationRef}</bdi>
                    </Link>
                  </td>
                  <td className="px-4 py-3">{p.customerName}</td>
                  <td className="px-4 py-3">
                    {t(`payments.kinds.${p.kind}`)}
                    {p.voidedAt && <span className="ms-1 text-xs font-semibold text-red-700">({t("payments.voided")})</span>}
                  </td>
                  <td className="px-4 py-3">{t(`payments.methods.${p.method}`)}</td>
                  <td className="px-4 py-3 text-xs">{p.recordedBy ?? "—"}</td>
                  <td
                    className={cn(
                      "whitespace-nowrap px-4 py-3 text-end font-semibold tabular",
                      p.voidedAt ? "line-through" : outgoing(p.kind) ? "text-red-700" : "text-ink",
                    )}
                  >
                    {outgoing(p.kind) ? "−" : ""}
                    {money(p.amountMad)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-slate-100 lg:hidden">
            {data.rows.map((p) => (
              <li key={p.id} className={cn("flex flex-col gap-1 p-4 text-sm", p.voidedAt && "bg-slate-50")}>
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/${locale}/admin/reservations/${p.reservationId}#payments`} className="font-semibold text-ink">
                    <bdi dir="ltr">{p.reservationRef}</bdi> · {p.customerName}
                  </Link>
                  <span className={cn("font-semibold tabular", p.voidedAt ? "text-muted line-through" : outgoing(p.kind) ? "text-red-700" : "text-ink")}>
                    {outgoing(p.kind) ? "−" : ""}
                    {money(p.amountMad)}
                  </span>
                </div>
                <p className="text-slate-600">
                  {t(`payments.kinds.${p.kind}`)} · {t(`payments.methods.${p.method}`)}
                  {p.voidedAt && <span className="ms-1 font-semibold text-red-700">({t("payments.voided")})</span>}
                </p>
                <p className="text-xs text-muted">
                  {formatDateTime(p.receivedAt, locale)} ·{" "}
                  <Link href={`${base}/${p.id}/receipt`} className="text-gold-700">
                    <bdi dir="ltr">{p.receiptNumber}</bdi>
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Pager
        page={filters.page}
        pages={data.pages}
        href={href}
        labels={{
          previous: t("reservations.previous"),
          next: t("reservations.nextPage"),
          status: t("reservations.page", { page: filters.page, pages: data.pages }),
        }}
      />
    </div>
  );
}
