import { Suspense } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AUDITED_ENTITIES, auditFiltersSchema, listAudit, type AuditedEntity } from "@/features/audit/queries";
import { diffRows, rowLabel } from "@/features/audit/diff";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";
import { Pager } from "@/components/shared/pager";

export default function AuditPage({ searchParams }: PageProps<"/[locale]/admin/audit">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}

const ACTION_TONE = {
  INSERT: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  UPDATE: "bg-gold-50 text-gold-800 ring-gold-200",
  DELETE: "bg-red-50 text-red-800 ring-red-200",
} as const;

async function Audit({ searchParams }: { searchParams: PageProps<"/[locale]/admin/audit">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;

  const raw = await searchParams;
  const filters = auditFiltersSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const { rows, total, pages, staff: team } = await listAudit(filters);
  const names = new Map(team.map((s) => [s.id, s.full_name]));
  const base = `/${locale}/admin/audit`;
  const href = (page: number) => {
    const qs = new URLSearchParams();
    for (const k of ["entity", "action", "actor", "from", "to"] as const) if (filters[k]) qs.set(k, filters[k]!);
    if (page > 1) qs.set("page", String(page));
    const s = qs.toString();
    return s ? `${base}?${s}` : base;
  };
  const link = (entity: string, id: string | null, deleted: boolean) => {
    if (!id || deleted) return null;
    const a = `/${locale}/admin`;
    if (entity === "reservations") return `${a}/reservations/${id}`;
    if (entity === "customers") return `${a}/customers/${id}`;
    if (entity === "vehicles") return `${a}/vehicles/${id}`;
    if (entity === "payments") return `${a}/payments/${id}/receipt`;
    return null;
  };
  const entityLabel = (e: string) =>
    (AUDITED_ENTITIES as readonly string[]).includes(e) ? t(`audit.entities.${e as AuditedEntity}`) : e;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("audit.title")} description={t("audit.subtitle")} />

      <form className="grid gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("audit.filters.entity")}
          <Select name="entity" defaultValue={filters.entity ?? ""}>
            <option value="">{t("audit.filters.all")}</option>
            {AUDITED_ENTITIES.map((e) => (
              <option key={e} value={e}>
                {t(`audit.entities.${e}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("audit.filters.action")}
          <Select name="action" defaultValue={filters.action ?? ""}>
            <option value="">{t("audit.filters.all")}</option>
            {(["INSERT", "UPDATE", "DELETE"] as const).map((a) => (
              <option key={a} value={a}>
                {t(`audit.actions.${a}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("audit.filters.actor")}
          <Select name="actor" defaultValue={filters.actor ?? ""}>
            <option value="">{t("audit.filters.all")}</option>
            <option value="system">{t("audit.system")}</option>
            {team.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("audit.filters.from")}
          <Input type="date" name="from" dir="ltr" defaultValue={filters.from} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("audit.filters.to")}
          <Input type="date" name="to" dir="ltr" defaultValue={filters.to} />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className={buttonVariants({ variant: "secondary" })}>
            {t("audit.filters.apply")}
          </button>
          <Link href={base} className={buttonVariants({ variant: "ghost" })}>
            {t("audit.filters.reset")}
          </Link>
        </div>
      </form>

      <p className="text-sm text-muted">{t("audit.count", { count: total })}</p>

      {rows.length === 0 ? (
        <EmptyState icon={<History aria-hidden className="size-5" />} title={t("audit.empty")} />
      ) : (
        <ol className="divide-y divide-slate-100 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          {rows.map((row) => {
            const changes = diffRows(row.before, row.after);
            const label = rowLabel(row.after) ?? rowLabel(row.before);
            const actor = row.actor_id ? (names.get(row.actor_id) ?? t("audit.deletedUser")) : t("audit.system");
            const target = link(row.entity, row.entity_id, row.action === "DELETE");
            return (
              <li key={row.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", ACTION_TONE[row.action])}>
                    {t(`audit.actions.${row.action}`)}
                  </span>
                  <span className="font-semibold text-ink">{entityLabel(row.entity)}</span>
                  {label &&
                    (target ? (
                      <Link href={target} className="font-medium text-gold-700 hover:underline">
                        <bdi>{label}</bdi>
                      </Link>
                    ) : (
                      <bdi className="text-slate-700">{label}</bdi>
                    ))}
                  <span className="text-muted">·</span>
                  <span className="text-slate-700">{actor}</span>
                  <span className="ms-auto whitespace-nowrap text-xs text-muted">{formatDateTime(row.created_at, locale)}</span>
                </div>
                {changes.length > 0 && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-xs text-muted hover:text-ink">
                      {row.action === "UPDATE"
                        ? t("audit.changed", { count: changes.length })
                        : row.action === "INSERT"
                          ? t("audit.created")
                          : t("audit.removed")}{" "}
                      · {t("audit.details")}
                    </summary>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full min-w-[32rem] text-xs">
                        <thead className="text-muted">
                          <tr>
                            <th scope="col" className="py-1 pe-3 text-start font-medium">{t("audit.field")}</th>
                            {row.action !== "INSERT" && <th scope="col" className="py-1 pe-3 text-start font-medium">{t("audit.before")}</th>}
                            {row.action !== "DELETE" && <th scope="col" className="py-1 text-start font-medium">{t("audit.after")}</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {changes.map((c) => (
                            <tr key={c.field} className="align-top">
                              <td className="py-1 pe-3 font-mono text-slate-600" dir="ltr">{c.field}</td>
                              {row.action !== "INSERT" && <td className="break-all py-1 pe-3 text-red-800"><bdi>{c.before}</bdi></td>}
                              {row.action !== "DELETE" && <td className="break-all py-1 text-emerald-800"><bdi>{c.after}</bdi></td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Pager
        page={filters.page}
        pages={pages}
        href={href}
        labels={{
          previous: t("reservations.previous"),
          next: t("reservations.nextPage"),
          status: t("reservations.page", { page: filters.page, pages }),
        }}
      />
    </div>
  );
}
