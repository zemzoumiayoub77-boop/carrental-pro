import { Suspense } from "react";
import Link from "next/link";
import { Search, Users, UserX } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { formatDate, formatMoney } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { listCustomers } from "@/features/reservations/customers";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function CustomersPage({ searchParams }: PageProps<"/[locale]/admin/customers">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}

async function Customers({ searchParams }: { searchParams: PageProps<"/[locale]/admin/customers">["searchParams"] }) {
  await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pageSize } = await listCustomers(q, page);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const base = `/${locale}/admin/customers`;
  const pageHref = (p: number) => `${base}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("customers.title")} description={t("customers.subtitle")} />
      <form role="search" className="flex gap-2">
        <label className="sr-only" htmlFor="q">{t("customers.search")}</label>
        <div className="relative flex-1">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input id="q" name="q" defaultValue={q} placeholder={t("customers.search")} className="ps-9" />
        </div>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("reservations.searchButton")}
        </button>
      </form>
      <p className="text-sm text-muted">{t("customers.count", { count: total })}</p>

      {rows.length === 0 ? (
        <EmptyState icon={<Users aria-hidden className="size-5" />} title={t("customers.empty")} />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`${base}/${c.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3.5 hover:bg-gold-50/40">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    {c.is_blacklisted && <UserX aria-label={t("customers.blacklisted")} className="size-4 text-red-600" />}
                    {c.full_name}
                  </p>
                  <p className="text-sm text-muted">
                    <bdi dir="ltr" className="whitespace-nowrap">{formatPhone(c.phone)}</bdi>
                    {c.email && (
                      <>
                        {" · "}
                        <bdi dir="ltr" className="break-all">{c.email}</bdi>
                      </>
                    )}
                    {c.city && ` · ${c.city}`}
                  </p>
                </div>
                <div className="flex gap-6 text-sm">
                  <span className="text-slate-600">{t("customers.bookings", { count: c.bookings })}</span>
                  <span className="min-w-24 text-end font-semibold text-ink tabular">{formatMoney(c.revenue, locale)}</span>
                  <span className="hidden w-28 text-end text-muted sm:inline">
                    {c.lastStart ? formatDate(c.lastStart, locale, { day: "numeric", month: "short", year: "numeric" }) : "—"}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm">
          {page > 1 ? <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "secondary", size: "sm" })}>{t("reservations.previous")}</Link> : <span />}
          <span className="text-muted">{t("reservations.page", { page, pages })}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "secondary", size: "sm" })}>{t("reservations.nextPage")}</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
