import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatDate, formatMoney, formatNumber, localized } from "@/lib/format";
import { listCategoriesWithCounts, listDiscounts, listSeasons, listVehicleOptions } from "@/features/fleet/catalogue/queries";
import { deleteDiscountAction, deleteSeasonAction } from "@/features/fleet/catalogue/actions";
import { DiscountForm, SeasonForm } from "@/features/fleet/catalogue/components/catalogue-forms";
import { CatalogueRow, CatalogueScreen, commonLabels, Flash, ListCard, MutedBadge } from "@/features/fleet/catalogue/catalogue-page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function PricingPage({ searchParams }: PageProps<"/[locale]/admin/pricing">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Pricing searchParams={searchParams} />
    </Suspense>
  );
}

const SEASON_LABELS = [
  "seasonName", "appliesTo", "category", "vehicle", "chooseCategory", "chooseVehicle", "from", "to",
  "mode", "percent", "fixed", "adjustment", "adjustmentHint", "dailyRate", "minDays",
] as const;

async function Pricing({ searchParams }: { searchParams: PageProps<"/[locale]/admin/pricing">["searchParams"] }) {
  const staff = await requireStaff();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const [seasons, discounts, categories, vehicles] = await Promise.all([
    listSeasons(),
    listDiscounts(),
    listCategoriesWithCounts(),
    listVehicleOptions(),
  ]);
  const base = `/${locale}/admin/pricing`;
  const editing = typeof params.edit === "string" ? seasons.find((s) => s.id === params.edit) : undefined;
  const showEditor = !!editing || params.new === "1";
  const day = (iso: string) => formatDate(`${iso}T12:00:00Z`, locale, { day: "numeric", month: "short", year: "numeric" });
  const seasonLabels = Object.fromEntries(SEASON_LABELS.map((k) => [k, t(`fleet.pricing.${k}`)])) as Record<
    (typeof SEASON_LABELS)[number],
    string
  >;

  return (
    <CatalogueScreen
      title={t("fleet.pricing.title")}
      description={t("fleet.pricing.subtitle")}
      addLabel={t("fleet.pricing.addSeason")}
      addHref={`${base}?new=1`}
      flash={<Flash t={t} params={params} />}
      editor={
        showEditor
          ? {
              title: editing ? t("fleet.pricing.editSeason") : t("fleet.pricing.addSeason"),
              form: (
                <SeasonForm
                  key={editing?.id ?? "new"}
                  locale={locale}
                  item={editing}
                  cancelHref={base}
                  common={commonLabels(t)}
                  categories={categories.map((c) => ({ id: c.id, label: localized(c.name, locale) }))}
                  vehicles={vehicles}
                  labels={seasonLabels}
                />
              ),
            }
          : undefined
      }
    >
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-slate-900">{t("fleet.pricing.seasons")}</h2>
        <p className="text-sm text-slate-600">{t("fleet.pricing.seasonsHint")}</p>
        {seasons.length === 0 ? (
          <p className="text-sm text-slate-600">{t("fleet.pricing.emptySeasons")}</p>
        ) : (
          <ListCard>
            {seasons.map((s) => {
              const target = s.vehicleName ?? (s.categoryName ? localized(s.categoryName, locale) : "—");
              const price =
                s.adjustment_percent !== null
                  ? `${s.adjustment_percent > 0 ? "+" : ""}${formatNumber(s.adjustment_percent, locale)} %`
                  : `${formatMoney(s.daily_rate_mad ?? 0, locale)} ${t("common.perDay")}`;
              return (
                <CatalogueRow
                  key={s.id}
                  id={s.id}
                  locale={locale}
                  t={t}
                  title={s.name}
                  badge={
                    <>
                      <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-semibold text-accent-700 tabular">
                        <bdi dir="ltr">{price}</bdi>
                      </span>
                      {s.min_days > 1 && <MutedBadge>{t("fleet.pricing.minDaysShort", { days: s.min_days })}</MutedBadge>}
                    </>
                  }
                  meta={`${target} · ${day(s.from)} – ${day(s.to)}`}
                  editHref={`${base}?edit=${s.id}`}
                  deleteAction={deleteSeasonAction}
                  deleteConfirm={t("fleet.pricing.deleteSeasonConfirm")}
                />
              );
            })}
          </ListCard>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t("fleet.pricing.discounts")}</CardTitle>
          <p className="text-sm text-slate-600">{t("fleet.pricing.discountsHint")}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {discounts.length === 0 ? (
            <p className="text-sm text-slate-600">{t("fleet.pricing.emptyDiscounts")}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {discounts.map((d) => (
                <li key={d.id} className="flex items-center gap-1 rounded-full border border-slate-200 bg-white ps-3">
                  <span className="text-sm text-slate-800">
                    {t("fleet.pricing.fromDays", { days: d.min_days })} ·{" "}
                    <strong className="tabular">
                      <bdi dir="ltr">−{formatNumber(Number(d.percent), locale)} %</bdi>
                    </strong>
                  </span>
                  <form action={deleteDiscountAction}>
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="id" value={d.id} />
                    <ConfirmSubmit
                      confirm={t("fleet.pricing.deleteDiscountConfirm")}
                      variant="ghost"
                      className="size-8 rounded-full p-0 text-red-600 hover:bg-red-50"
                      ariaLabel={t("form.delete")}
                    >
                      <Trash2 aria-hidden />
                    </ConfirmSubmit>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <div className="max-w-md">
            <DiscountForm
              locale={locale}
              common={commonLabels(t)}
              labels={{
                minDays: t("fleet.pricing.discountMinDays"),
                percent: t("fleet.pricing.discountPercent"),
                add: t("fleet.pricing.addDiscount"),
              }}
            />
          </div>
        </CardContent>
      </Card>
    </CatalogueScreen>
  );
}
