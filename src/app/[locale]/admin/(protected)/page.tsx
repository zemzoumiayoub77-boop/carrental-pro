import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Car, Clock, Gauge, TriangleAlert, UserX } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { getDashboardData, getDashboardFinance } from "@/features/dashboard/queries";
import { FinanceSection } from "@/features/dashboard/components/finance-section";
import { formatDate, formatMoney, localized } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { CountUp } from "@/features/dashboard/components/count-up";

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-slate-200/60" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const isManager = hasRole(staff, ROLES.managers);
  const [data, finance] = await Promise.all([getDashboardData(), isManager ? getDashboardFinance(6) : Promise.resolve(null)]);

  const stats = [
    { label: t("admin.dashboard.pending"), value: data.pending, Icon: Clock, tone: "bg-amber-50 text-amber-700" },
    { label: t("admin.dashboard.pickupsToday"), value: data.pickupsToday, Icon: ArrowUpFromLine, tone: "bg-gold-50 text-gold-700" },
    { label: t("admin.dashboard.returnsToday"), value: data.returnsToday, Icon: ArrowDownToLine, tone: "bg-emerald-50 text-emerald-700" },
    { label: t("admin.dashboard.onRent"), value: data.onRent, Icon: Car, tone: "bg-violet-50 text-violet-700" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t("admin.dashboard.greeting", { name: staff.fullName.split(" ")[0] })}
        </h1>
        <p className="mt-1 text-slate-600">{t("admin.dashboard.subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map(({ label, value, Icon, tone }) => (
          <Card key={label}>
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              <span className={`grid size-9 place-items-center rounded-lg ${tone}`}>
                <Icon aria-hidden className="size-4.5" />
              </span>
              <div>
                <p className="text-3xl font-bold text-slate-900 tabular">
                  <CountUp value={value} locale={locale} />
                </p>
                <p className="text-sm text-slate-600">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex items-center gap-4 p-4 sm:p-5">
          <span className="grid size-9 place-items-center rounded-lg bg-slate-100 text-slate-700">
            <Gauge aria-hidden className="size-4.5" />
          </span>
          <div className="flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-slate-800">{t("admin.dashboard.utilization")}</p>
              <p className="text-sm font-semibold text-slate-900 tabular">{data.utilization}%</p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="animate-grow-x h-full rounded-full bg-gold-600" style={{ width: `${data.utilization}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {t("admin.dashboard.fleetAvailable", { count: data.fleetSize - data.onRent, total: data.fleetSize })}
            </p>
          </div>
        </CardContent>
      </Card>

      {finance && <FinanceSection finance={finance} locale={locale} t={t} />}

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.dashboard.pendingTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0 pt-3">
          {data.requests.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-600">{t("admin.dashboard.noPending")}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.requests.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/${locale}/admin/reservations/${r.id}`} className="font-medium text-slate-900 hover:text-gold-700">
                        {r.customerName}
                      </Link>
                      {r.customerBlacklisted && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200">
                          <UserX aria-hidden className="size-3.5" />
                          {t("admin.dashboard.blacklisted")}
                        </span>
                      )}
                      {r.conflict && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-800 ring-1 ring-orange-200">
                          <TriangleAlert aria-hidden className="size-3.5" />
                          {t("errors.exclusion")}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {r.vehicle} · {formatDate(r.startAt, locale)} – {formatDate(r.endAt, locale)} (
                      {t("admin.dashboard.days", { count: r.days })}) · {localized(r.pickup, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <p className="font-semibold text-slate-900 tabular">{formatMoney(r.totalMad, locale)}</p>
                    <div className="flex items-center gap-2">
                      <bdi dir="ltr" className="text-xs text-slate-500 tabular">
                        {r.reference}
                      </bdi>
                      <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
