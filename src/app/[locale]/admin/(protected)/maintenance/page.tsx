import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CalendarDays, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { companyParts } from "@/lib/datetime";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { companyToday } from "@/features/public/search";
import { listMaintenance } from "@/features/reservations/queries";
import { operationsMessages } from "@/features/reservations/messages";
import { deleteMaintenanceAction } from "@/features/reservations/actions";
import { listVehicleOptions } from "@/features/fleet/catalogue/queries";
import { MaintenanceForm } from "@/features/reservations/components/maintenance-form";
import { addDays } from "@/features/reservations/calendar-range";
import { Alert } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function MaintenancePage({ searchParams }: PageProps<"/[locale]/admin/maintenance">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Maintenance searchParams={searchParams} />
    </Suspense>
  );
}

async function Maintenance({ searchParams }: { searchParams: PageProps<"/[locale]/admin/maintenance">["searchParams"] }) {
  const staff = await requireStaff();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;
  await connection();
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const [items, vehicles, messages] = await Promise.all([listMaintenance(), listVehicleOptions(), operationsMessages(locale)]);
  const base = `/${locale}/admin/maintenance`;
  const editing = typeof params.edit === "string" ? items.find((i) => i.id === params.edit) : undefined;
  const showForm = !!editing || params.new === "1";
  const today = companyToday();

  const phaseStyle = { past: "bg-slate-100 text-slate-600", current: "bg-amber-50 text-amber-800", upcoming: "bg-gold-50 text-gold-800" };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("maintenance.title")}
        description={t("maintenance.subtitle")}
        actions={
          <>
            <Link href={`/${locale}/admin/calendar`} className={buttonVariants({ variant: "secondary" })}>
              <CalendarDays aria-hidden />
              {t("admin.nav.calendar")}
            </Link>
            {!showForm && (
              <Link href={`${base}?new=1`} className={buttonVariants()}>
                <Plus aria-hidden />
                {t("maintenance.add")}
              </Link>
            )}
          </>
        }
      />

      {params.saved && <Alert tone="success">{t("form.saved")}</Alert>}
      {params.deleted && <Alert tone="success">{t("form.deleted")}</Alert>}
      {params.error && <Alert>{params.error === "forbidden" ? t("errors.forbidden") : t("errors.generic")}</Alert>}

      {showForm && (
        <Card className="border-gold-300">
          <CardHeader>
            <CardTitle>{editing ? t("maintenance.edit") : t("maintenance.add")}</CardTitle>
          </CardHeader>
          <CardContent>
            <MaintenanceForm
              key={editing?.id ?? "new"}
              locale={locale}
              messages={messages}
              vehicles={vehicles}
              cancelHref={base}
              defaults={{ vehicleId: typeof params.vehicle === "string" ? params.vehicle : undefined, from: today, to: addDays(today, 1) }}
              item={
                editing && {
                  id: editing.id,
                  vehicleId: editing.vehicleId,
                  kind: editing.kind as "maintenance" | "other",
                  reason: editing.reason,
                  note: editing.note,
                  from: companyParts(editing.start).date,
                  fromTime: companyParts(editing.start).time,
                  to: companyParts(editing.end).date,
                  toTime: companyParts(editing.end).time,
                }
              }
            />
          </CardContent>
        </Card>
      )}

      {items.length === 0 ? (
        <EmptyState icon={<Wrench aria-hidden className="size-5" />} title={t("maintenance.empty")} />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          {items.map((b) => {
            const p = b.phase;
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                    {b.vehicle}
                    <bdi dir="ltr" className="text-xs font-normal text-muted">{b.plate}</bdi>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", phaseStyle[p])}>{t(`maintenance.${p}`)}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    {t(`maintenance.kinds.${b.kind as "maintenance" | "other"}`)}
                    {b.reason ? ` · ${b.reason}` : ""} · {formatDateTime(b.start, locale)} → {formatDateTime(b.end, locale)}
                  </p>
                  {b.note && <p className="text-xs text-muted">{b.note}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <Link href={`${base}?edit=${b.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                    <Pencil aria-hidden />
                    {t("form.edit")}
                  </Link>
                  <form action={deleteMaintenanceAction}>
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="id" value={b.id} />
                    <ConfirmSubmit confirm={t("maintenance.deleteConfirm")} variant="ghost" className="text-red-600 hover:bg-red-50" ariaLabel={t("form.delete")}>
                      <Trash2 aria-hidden />
                    </ConfirmSubmit>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
