import { Suspense } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listNotifications, notificationFiltersSchema } from "@/features/notifications/queries";
import { NotificationStatus } from "@/features/notifications/components/notification-status";
import { Alert } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";
import { Pager } from "@/components/shared/pager";

export default function NotificationsPage({ searchParams }: PageProps<"/[locale]/admin/notifications">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Notifications searchParams={searchParams} />
    </Suspense>
  );
}

async function Notifications({ searchParams }: { searchParams: PageProps<"/[locale]/admin/notifications">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;

  const raw = await searchParams;
  const filters = notificationFiltersSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const { rows, total, pages } = await listNotifications(filters);
  const configured = !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const base = `/${locale}/admin/notifications`;
  const href = (page: number, status = filters.status) => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (page > 1) qs.set("page", String(page));
    const s = qs.toString();
    return s ? `${base}?${s}` : base;
  };
  const tabs = [undefined, "sent", "failed", "skipped"] as const;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("notifications.title")} description={t("notifications.subtitle")} />
      {!configured && <Alert tone="warning">{t("notifications.notConfigured")}</Alert>}

      <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1" aria-label={t("notifications.columns.status")}>
        {tabs.map((s) => (
          <Link
            key={s ?? "all"}
            href={href(1, s)}
            aria-current={filters.status === s ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium",
              filters.status === s ? "border-ink bg-ink text-white" : "border-slate-200 bg-white text-slate-700 hover:border-gold-300",
            )}
          >
            {s ? t(`notifications.status.${s}`) : t("audit.filters.all")}
          </Link>
        ))}
      </nav>

      <p className="text-sm text-muted">{t("notifications.count", { count: total })}</p>

      {rows.length === 0 ? (
        <EmptyState icon={<Mail aria-hidden className="size-5" />} title={t("notifications.empty")} />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
          {rows.map((n) => (
            <li key={n.id} className="flex flex-col gap-1.5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-ink">
                  {t(`notifications.kinds.${n.kind}`)}
                  {n.reference && n.reservation_id && (
                    <>
                      {" · "}
                      <Link href={`/${locale}/admin/reservations/${n.reservation_id}`} className="text-gold-700 hover:underline">
                        <bdi dir="ltr">{n.reference}</bdi>
                      </Link>
                    </>
                  )}
                </p>
                <p className="truncate text-xs text-muted">{n.subject}</p>
                <p className="text-xs text-muted">
                  {formatDateTime(n.created_at, locale)} · <bdi dir="ltr" className="break-all">{n.recipient}</bdi>
                  {n.error && <> · <bdi dir="ltr">{n.error}</bdi></>}
                </p>
              </div>
              <NotificationStatus status={n.status} label={t(`notifications.status.${n.status}`)} />
            </li>
          ))}
        </ul>
      )}

      <Pager
        page={filters.page}
        pages={pages}
        href={(p) => href(p)}
        labels={{
          previous: t("reservations.previous"),
          next: t("reservations.nextPage"),
          status: t("reservations.page", { page: filters.page, pages }),
        }}
      />
    </div>
  );
}
