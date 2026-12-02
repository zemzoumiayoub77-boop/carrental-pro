import Link from "next/link";
import { CalendarCheck, HandCoins, ShieldCheck, Wallet } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Translator } from "@/i18n/translator";
import { formatDate, formatMoney } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ReservationSource } from "@/types/database";
import type { DashboardFinance } from "../queries";
import { GroupedBars, RankedBars } from "./charts";
import { CountUp } from "./count-up";

/** Managers' money view: real bookings and payments only. */
export function FinanceSection({ finance, locale, t }: { finance: DashboardFinance; locale: Locale; t: Translator }) {
  const money = (n: number) => formatMoney(n, locale);
  const current = finance.monthly.at(-1);
  const monthLabel = (iso: string) => formatDate(`${iso}T12:00:00Z`, locale, { month: "short", year: "2-digit" });
  const hasActivity = finance.monthly.some((m) => m.bookedMad > 0 || m.collectedMad > 0);
  const tiles = [
    { label: t("admin.dashboard.bookedMonth"), value: current?.bookedMad ?? 0, Icon: CalendarCheck },
    { label: t("admin.dashboard.collectedMonth"), value: current?.collectedMad ?? 0, Icon: Wallet },
    { label: t("admin.dashboard.toCollect"), value: finance.toCollectMad, Icon: HandCoins, hint: t("admin.dashboard.toCollectHint") },
    { label: t("admin.dashboard.depositsHeld"), value: finance.depositsHeldMad, Icon: ShieldCheck },
  ];

  return (
    <section aria-labelledby="finance-title" className="flex flex-col gap-4">
      <h2 id="finance-title" className="font-display text-lg font-semibold text-ink">
        {t("admin.dashboard.finance")}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map(({ label, value, Icon, hint }) => (
          <Card key={label}>
            <CardContent className="flex flex-col gap-2 p-4 sm:p-5">
              <span className="grid size-9 place-items-center rounded-lg bg-ink text-gold-400">
                <Icon aria-hidden className="size-4.5" />
              </span>
              <p className="text-xl font-bold text-ink tabular sm:text-2xl">
                <CountUp value={value} locale={locale} kind="money" />
              </p>
              <p className="text-sm text-slate-600">{label}</p>
              {hint && <p className="text-xs text-muted">{hint}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("admin.dashboard.monthlyTitle")}</CardTitle>
            <p className="text-xs text-muted">{t("admin.dashboard.monthlyHint")}</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {hasActivity ? (
              <GroupedBars
                data={finance.monthly.map((m) => ({ label: monthLabel(m.month), values: [m.bookedMad, m.collectedMad] }))}
                seriesLabels={[t("admin.dashboard.booked"), t("admin.dashboard.collected")]}
                format={money}
                ariaLabel={t("admin.dashboard.monthlyTitle")}
              />
            ) : (
              <p className="text-sm text-muted">{t("admin.dashboard.noData")}</p>
            )}
            <details className="text-sm">
              <summary className="cursor-pointer text-xs font-medium text-gold-700">{t("admin.dashboard.tableView")}</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[28rem] text-xs">
                  <thead className="text-muted">
                    <tr>
                      <th scope="col" className="py-1 text-start font-medium">{t("admin.dashboard.month")}</th>
                      <th scope="col" className="py-1 text-end font-medium">{t("admin.dashboard.bookings")}</th>
                      <th scope="col" className="py-1 text-end font-medium">{t("admin.dashboard.rentalDays")}</th>
                      <th scope="col" className="py-1 text-end font-medium">{t("admin.dashboard.booked")}</th>
                      <th scope="col" className="py-1 text-end font-medium">{t("admin.dashboard.collected")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular">
                    {finance.monthly.map((m) => (
                      <tr key={m.month}>
                        <td className="py-1">{monthLabel(m.month)}</td>
                        <td className="py-1 text-end">{m.bookings}</td>
                        <td className="py-1 text-end">{m.rentalDays}</td>
                        <td className="py-1 text-end">{money(m.bookedMad)}</td>
                        <td className="py-1 text-end">{money(m.collectedMad)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("admin.dashboard.utilizationMonth")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="font-display text-4xl font-semibold text-ink tabular">{finance.utilizationMonth}%</p>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="animate-grow-x h-full rounded-full bg-[#A9843F]" style={{ width: `${finance.utilizationMonth}%` }} />
            </div>
            <p className="text-xs text-muted">{t("admin.dashboard.utilizationHint")}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("admin.dashboard.sourcesTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {finance.sources.length === 0 ? (
              <p className="text-sm text-muted">{t("admin.dashboard.noData")}</p>
            ) : (
              <RankedBars
                data={finance.sources.map((s) => ({
                  key: s.source,
                  label: t(`sources.${s.source as ReservationSource}`),
                  value: s.bookings,
                  detail: money(s.bookedMad),
                }))}
                format={(n) => t("admin.dashboard.bookingsCount", { count: n })}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("admin.dashboard.topVehiclesTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {finance.topVehicles.length === 0 ? (
              <p className="text-sm text-muted">{t("admin.dashboard.noData")}</p>
            ) : (
              <RankedBars
                data={finance.topVehicles.map((v) => ({
                  key: v.vehicleId,
                  label: (
                    <Link href={`/${locale}/admin/vehicles/${v.vehicleId}`} className="hover:text-gold-700">
                      {v.label}
                    </Link>
                  ),
                  value: v.bookedMad,
                  detail: t("admin.dashboard.days", { count: v.rentalDays }),
                }))}
                format={money}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
