import { Suspense } from "react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatMoney, localized } from "@/lib/format";
import { listExtras } from "@/features/fleet/catalogue/queries";
import { deleteExtraAction } from "@/features/fleet/catalogue/actions";
import { ExtraForm } from "@/features/fleet/catalogue/components/catalogue-forms";
import { CatalogueRow, CatalogueScreen, commonLabels, Flash, ListCard, MutedBadge } from "@/features/fleet/catalogue/catalogue-page";
import { EXTRA_PRICING } from "@/features/fleet/constants";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function ExtrasPage({ searchParams }: PageProps<"/[locale]/admin/extras">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Extras searchParams={searchParams} />
    </Suspense>
  );
}

async function Extras({ searchParams }: { searchParams: PageProps<"/[locale]/admin/extras">["searchParams"] }) {
  const staff = await requireStaff();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const items = await listExtras();
  const base = `/${locale}/admin/extras`;
  const editing = typeof params.edit === "string" ? items.find((i) => i.id === params.edit) : undefined;
  const showEditor = !!editing || params.new === "1";

  const labels = {
    name: t("fleet.extras.name"),
    description: t("fleet.extras.description"),
    price: t("fleet.extras.price"),
    pricing: t("fleet.extras.pricing"),
    maxQty: t("fleet.extras.maxQty"),
    active: t("fleet.extras.active"),
    sortOrder: t("fleet.extras.sortOrder"),
    pricingTypes: Object.fromEntries(EXTRA_PRICING.map((k) => [k, t(`fleet.extras.pricingTypes.${k}`)])),
  };

  return (
    <CatalogueScreen
      title={t("fleet.extras.title")}
      description={t("fleet.extras.subtitle")}
      addLabel={t("fleet.extras.add")}
      addHref={`${base}?new=1`}
      flash={<Flash t={t} params={params} inUseKey="fleet.extras.inUse" />}
      editor={
        showEditor
          ? {
              title: editing ? t("fleet.extras.edit") : t("fleet.extras.add"),
              form: <ExtraForm key={editing?.id ?? "new"} locale={locale} item={editing} cancelHref={base} common={commonLabels(t)} labels={labels} />,
            }
          : undefined
      }
    >
      {items.length === 0 ? (
        <p className="text-sm text-slate-600">{t("fleet.extras.empty")}</p>
      ) : (
        <ListCard>
          {items.map((x) => (
            <CatalogueRow
              key={x.id}
              id={x.id}
              locale={locale}
              t={t}
              title={localized(x.name, locale)}
              badge={!x.is_active && <MutedBadge>{t("fleet.extras.inactive")}</MutedBadge>}
              meta={`${formatMoney(Number(x.price_mad), locale)} ${labels.pricingTypes[x.pricing]}${
                x.description ? ` · ${localized(x.description, locale)}` : ""
              }`}
              editHref={`${base}?edit=${x.id}`}
              deleteAction={deleteExtraAction}
              deleteConfirm={t("fleet.extras.deleteConfirm")}
            />
          ))}
        </ListCard>
      )}
    </CatalogueScreen>
  );
}
