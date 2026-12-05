import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Car, ImageOff, Plus, Search } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatMoney, formatPlate, localized } from "@/lib/format";
import { vehicleImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { listCategories, listVehicles, type VehicleFilters } from "@/features/fleet/vehicles/queries";
import { VEHICLE_STATUSES } from "@/features/fleet/constants";
import { buttonVariants } from "@/components/ui/button";
import { Alert, Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function VehiclesPage({ searchParams }: PageProps<"/[locale]/admin/vehicles">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Vehicles searchParams={searchParams} />
    </Suspense>
  );
}

const statusStyle = {
  active: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  maintenance: "bg-amber-50 text-amber-800 ring-amber-200",
  retired: "bg-slate-100 text-slate-600 ring-slate-200",
} as const;

async function Vehicles({ searchParams }: { searchParams: PageProps<"/[locale]/admin/vehicles">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const statusParam = one(params.status);
  const filters: VehicleFilters = {
    q: one(params.q),
    category: one(params.category),
    status:
      statusParam === "archived" || (VEHICLE_STATUSES as readonly string[]).includes(statusParam ?? "")
        ? (statusParam as VehicleFilters["status"])
        : undefined,
  };
  const [vehicles, categories] = await Promise.all([listVehicles(filters), listCategories()]);
  const canEdit = hasRole(staff, ROLES.managers);
  const base = `/${locale}/admin/vehicles`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("fleet.vehicles.title")}
        description={t("fleet.vehicles.subtitle")}
        actions={
          canEdit && (
            <Link href={`${base}/new`} className={buttonVariants()}>
              <Plus aria-hidden />
              {t("fleet.vehicles.add")}
            </Link>
          )
        }
      />

      {params.archived && <Alert tone="success">{t("fleet.vehicles.archivedMsg")}</Alert>}
      {params.deleted && <Alert tone="success">{t("fleet.vehicles.deletedMsg")}</Alert>}

      <form className="grid gap-2 rounded-[var(--radius-card)] border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
        <label className="sr-only" htmlFor="q">
          {t("fleet.vehicles.search")}
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input id="q" name="q" defaultValue={filters.q} placeholder={t("fleet.vehicles.search")} className="ps-9" />
        </div>
        <Select name="category" defaultValue={filters.category ?? ""} aria-label={t("fleet.vehicles.fields.category")}>
          <option value="">{t("fleet.vehicles.allCategories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {localized(c.name, locale)}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={filters.status ?? ""} aria-label={t("fleet.vehicles.fields.status")}>
          <option value="">{t("fleet.vehicles.allStatuses")}</option>
          {VEHICLE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`fleet.status.${s}`)}
            </option>
          ))}
          <option value="archived">{t("fleet.vehicles.archived")}</option>
        </Select>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("fleet.vehicles.filter")}
        </button>
      </form>

      <p className="text-sm text-slate-600">{t("fleet.vehicles.count", { count: vehicles.length })}</p>

      {vehicles.length === 0 ? (
        <EmptyState
          icon={<Car aria-hidden className="size-5" />}
          title={t("fleet.vehicles.empty")}
          text={t("fleet.vehicles.emptyText")}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {vehicles.map((v) => (
            <li key={v.id}>
              <Link
                href={`${base}/${v.id}`}
                className="flex gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-3 shadow-[var(--shadow-card)] transition-colors hover:border-gold-300"
              >
                <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {v.coverPath ? (
                    <Image
                      src={vehicleImageUrl(v.coverPath)}
                      alt=""
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex h-full flex-col items-center justify-center gap-1 text-[11px] text-slate-500">
                      <ImageOff aria-hidden className="size-4" />
                      {t("fleet.vehicles.noPhoto")}
                    </span>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-semibold text-slate-900">
                    {v.brand} {v.model} <span className="font-normal text-slate-500">{v.year}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    <bdi dir="ltr">{formatPlate(v.plate_number)}</bdi>
                    {v.category && <> · {localized(v.category, locale)}</>}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-1.5">
                    {v.deleted_at ? (
                      <Badge className="bg-slate-100 text-slate-600 ring-slate-200">{t("fleet.vehicles.archived")}</Badge>
                    ) : (
                      <>
                        <Badge className={statusStyle[v.status]}>{t(`fleet.status.${v.status}`)}</Badge>
                        <Badge
                          className={
                            v.is_published ? "bg-gold-50 text-gold-800 ring-gold-200" : "bg-white text-slate-500 ring-slate-200"
                          }
                        >
                          {v.is_published ? t("fleet.vehicles.online") : t("fleet.vehicles.offline")}
                        </Badge>
                      </>
                    )}
                    <span className="ms-auto text-sm font-semibold text-slate-900 tabular">
                      {t("fleet.vehicles.perDay", { price: formatMoney(v.base_daily_rate_mad, locale) })}
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", className)}>
      {children}
    </span>
  );
}
