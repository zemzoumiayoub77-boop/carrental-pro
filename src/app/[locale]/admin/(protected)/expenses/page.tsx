import { Suspense } from "react";
import { Plus, Receipt } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { getMessages } from "@/i18n/messages";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { companyParts } from "@/lib/datetime";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listExpenses, listVehicleOptions } from "@/features/finance/queries";
import { EXPENSE_CATEGORIES, expenseFiltersSchema, resolvePeriod } from "@/features/finance/schemas";
import { ExpenseForm, VoidExpenseForm } from "@/features/finance/components/expense-forms";
import { buttonVariants } from "@/components/ui/button";
import { Alert, Input, Select } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";
import { Pager } from "@/components/shared/pager";

export default function ExpensesPage({ searchParams }: PageProps<"/[locale]/admin/expenses">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Expenses searchParams={searchParams} />
    </Suspense>
  );
}

async function Expenses({ searchParams }: { searchParams: PageProps<"/[locale]/admin/expenses">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;

  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const filters = expenseFiltersSchema.parse(raw);
  const today = companyParts(new Date().toISOString()).date;
  const { from, to } = resolvePeriod(filters, today);
  const [data, vehicles, m] = await Promise.all([
    listExpenses({ ...filters, from, to }),
    listVehicleOptions(),
    getMessages(locale),
  ]);
  const messages = { finance: m.finance, payments: m.payments, form: m.form, errors: m.errors };
  const money = (n: number) => formatMoney(n, locale);
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, locale, { day: "numeric", month: "short", year: "numeric" });
  const base = `/${locale}/admin/expenses`;
  const href = (page: number) => {
    const qs = new URLSearchParams({ from, to });
    if (filters.category) qs.set("category", filters.category);
    if (filters.voided) qs.set("voided", "1");
    if (page > 1) qs.set("page", String(page));
    return `${base}?${qs}`;
  };
  const done = raw.done === "recorded" ? t("finance.expenses.recorded") : raw.done === "voided" ? t("finance.expenses.voided") : null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("finance.expenses.title")}
        description={t("finance.expenses.subtitle")}
        actions={
          <a href={`/${locale}/admin/reports?from=${from}&to=${to}`} className={buttonVariants({ variant: "secondary" })}>
            {t("admin.nav.reports")}
          </a>
        }
      />
      {done && <Alert tone="success">{done}</Alert>}

      <details className="group rounded-[var(--radius-card)] border border-slate-200 bg-white" open={data.total === 0 && !filters.voided}>
        <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold text-ink">
          <Plus aria-hidden className="size-4 text-gold-700 transition-transform group-open:rotate-45" />
          {t("finance.expenses.add")}
        </summary>
        <div className="border-t border-slate-100 p-4">
          <ExpenseForm locale={locale} messages={messages} today={today} vehicles={vehicles} />
        </div>
      </details>

      <form className="grid gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("finance.reports.from")}
          <Input type="date" name="from" dir="ltr" defaultValue={from} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("finance.reports.to")}
          <Input type="date" name="to" dir="ltr" defaultValue={to} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("finance.expenses.fields.category")}
          <Select name="category" defaultValue={filters.category ?? ""}>
            <option value="">{t("payments.filters.all")}</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`finance.categories.${c}`)}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" name="voided" value="1" defaultChecked={!!filters.voided} className="size-4 accent-gold-600" />
            {t("finance.expenses.showVoided")}
          </label>
          <button type="submit" className={buttonVariants({ variant: "secondary" })}>
            {t("payments.filters.apply")}
          </button>
        </div>
      </form>

      <Card>
        <CardContent className="flex flex-wrap items-baseline justify-between gap-3 p-4 sm:p-5">
          <div>
            <p className="text-sm text-muted">{t("finance.expenses.sum")}</p>
            <p className="font-display text-2xl font-semibold text-ink tabular">{money(data.sumMad)}</p>
          </div>
          <p className="text-sm text-muted">{t("finance.expenses.count", { count: data.total })}</p>
        </CardContent>
      </Card>

      {data.rows.length === 0 ? (
        <EmptyState icon={<Receipt aria-hidden className="size-5" />} title={t("finance.expenses.empty")} />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          {data.rows.map((e) => (
            <li key={e.id} className={cn("flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4", e.voidedAt && "bg-slate-50 text-muted")}>
              <div className="w-28 shrink-0 text-sm text-slate-600 tabular">{day(e.spentOn)}</div>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gold-50 px-2 py-0.5 text-xs font-semibold text-gold-800">
                    {t(`finance.categories.${e.category}`)}
                  </span>
                  <span className={cn("font-medium text-ink", e.voidedAt && "text-muted line-through")}>{e.description}</span>
                  {e.voidedAt && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{t("finance.expenses.voidedLabel")}</span>
                  )}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {[e.vehicleLabel, e.supplier, t(`payments.methods.${e.method}`), e.recordedBy].filter(Boolean).join(" · ")}
                </p>
                {e.voidedAt && (
                  <p className="mt-1 text-xs text-red-700">
                    {t("finance.expenses.voidedBy", { name: e.voidedBy ?? "—", reason: e.voidReason ?? "" })}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2 sm:min-w-32">
                <span className={cn("font-semibold text-ink tabular", e.voidedAt && "text-muted line-through")}>{money(e.amountMad)}</span>
                {!e.voidedAt && <VoidExpenseForm locale={locale} messages={messages} expenseId={e.id} />}
              </div>
            </li>
          ))}
        </ul>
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
