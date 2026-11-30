import { Suspense } from "react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatMoney, localized } from "@/lib/format";
import { listLocations } from "@/features/fleet/catalogue/queries";
import { deleteLocationAction } from "@/features/fleet/catalogue/actions";
import { LocationForm } from "@/features/fleet/catalogue/components/catalogue-forms";
import { CatalogueRow, CatalogueScreen, commonLabels, Flash, ListCard, MutedBadge } from "@/features/fleet/catalogue/catalogue-page";
import { LOCATION_TYPES } from "@/features/fleet/constants";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function LocationsPage({ searchParams }: PageProps<"/[locale]/admin/locations">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Locations searchParams={searchParams} />
    </Suspense>
  );
}

async function Locations({ searchParams }: { searchParams: PageProps<"/[locale]/admin/locations">["searchParams"] }) {
  const staff = await requireStaff();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const items = await listLocations();
  const base = `/${locale}/admin/locations`;
  const editing = typeof params.edit === "string" ? items.find((i) => i.id === params.edit) : undefined;
  const showEditor = !!editing || params.new === "1";
  const fee = (n: number) => (Number(n) === 0 ? t("fleet.locations.free") : formatMoney(Number(n), locale));

  const labels = {
    name: t("fleet.locations.name"),
    type: t("fleet.locations.type"),
    city: t("fleet.locations.city"),
    address: t("fleet.locations.address"),
    pickupFee: t("fleet.locations.pickupFee"),
    returnFee: t("fleet.locations.returnFee"),
    active: t("fleet.locations.active"),
    sortOrder: t("fleet.locations.sortOrder"),
    types: Object.fromEntries(LOCATION_TYPES.map((k) => [k, t(`fleet.locations.types.${k}`)])),
  };

  return (
    <CatalogueScreen
      title={t("fleet.locations.title")}
      description={t("fleet.locations.subtitle")}
      addLabel={t("fleet.locations.add")}
      addHref={`${base}?new=1`}
      flash={<Flash t={t} params={params} inUseKey="fleet.locations.inUse" />}
      editor={
        showEditor
          ? {
              title: editing ? t("fleet.locations.edit") : t("fleet.locations.add"),
              form: <LocationForm key={editing?.id ?? "new"} locale={locale} item={editing} cancelHref={base} common={commonLabels(t)} labels={labels} />,
            }
          : undefined
      }
    >
      {items.length === 0 ? (
        <p className="text-sm text-slate-600">{t("fleet.locations.empty")}</p>
      ) : (
        <ListCard>
          {items.map((l) => (
            <CatalogueRow
              key={l.id}
              id={l.id}
              locale={locale}
              t={t}
              title={localized(l.name, locale)}
              badge={
                <>
                  <MutedBadge>{labels.types[l.type]}</MutedBadge>
                  {!l.is_active && <MutedBadge>{t("fleet.locations.inactive")}</MutedBadge>}
                </>
              }
              meta={`${l.city} · ${t("fleet.locations.fees", { pickup: fee(l.pickup_fee_mad), return: fee(l.return_fee_mad) })}`}
              editHref={`${base}?edit=${l.id}`}
              deleteAction={deleteLocationAction}
              deleteConfirm={t("fleet.locations.deleteConfirm")}
            />
          ))}
        </ListCard>
      )}
    </CatalogueScreen>
  );
}
