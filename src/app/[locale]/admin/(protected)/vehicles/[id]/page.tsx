import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatPlate, localized } from "@/lib/format";
import { getVehicle, listCategories } from "@/features/fleet/vehicles/queries";
import { photoLabels, vehicleFormLabels } from "@/features/fleet/vehicles/labels";
import { archiveVehicleAction, deleteVehicleAction } from "@/features/fleet/vehicles/actions";
import { VehicleForm } from "@/features/fleet/vehicles/components/vehicle-form";
import { PhotoManager } from "@/features/fleet/vehicles/components/photo-manager";
import { Alert } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function VehiclePage(props: PageProps<"/[locale]/admin/vehicles/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <VehicleDetail {...props} />
    </Suspense>
  );
}

async function VehicleDetail({ params, searchParams }: PageProps<"/[locale]/admin/vehicles/[id]">) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const { id } = await params;
  const query = await searchParams;
  const [result, categories] = await Promise.all([getVehicle(id), listCategories()]);
  if (!result) notFound();

  const { vehicle, images } = result;
  const canEdit = hasRole(staff, ROLES.managers);
  const archived = !!vehicle.deleted_at;
  const name = `${vehicle.brand} ${vehicle.model}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`${name} ${vehicle.year}`}
        description={<bdi dir="ltr">{formatPlate(vehicle.plate_number)}</bdi>}
        back={{ href: `/${locale}/admin/vehicles`, label: t("fleet.vehicles.back") }}
        actions={
          canEdit && (
            <div className="flex flex-wrap gap-2">
            {hasRole(staff, ROLES.owner) && (
              <form action={deleteVehicleAction}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="id" value={vehicle.id} />
                <ConfirmSubmit confirm={t("fleet.vehicles.deleteConfirm", { name })} variant="ghost" size="md" className="text-red-700 hover:bg-red-50">
                  <Trash2 aria-hidden />
                  {t("fleet.vehicles.delete")}
                </ConfirmSubmit>
              </form>
            )}
            <form action={archiveVehicleAction}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="id" value={vehicle.id} />
              {archived && <input type="hidden" name="restore" value="1" />}
              <ConfirmSubmit
                confirm={archived ? t("fleet.vehicles.restore") + " ?" : t("fleet.vehicles.archiveConfirm")}
                size="md"
              >
                {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
                {archived ? t("fleet.vehicles.restore") : t("fleet.vehicles.archive")}
              </ConfirmSubmit>
            </form>
            </div>
          )
        }
      />

      {query.created && <Alert tone="success">{t("fleet.vehicles.created")}</Alert>}
      {query.restored && <Alert tone="success">{t("fleet.vehicles.restoredMsg")}</Alert>}
      {query.error === "has_bookings" && <Alert>{t("errors.vehicle_has_bookings")}</Alert>}
      {query.error === "generic" && <Alert>{t("errors.generic")}</Alert>}
      {query.error === "has_history" && <Alert tone="warning">{t("fleet.vehicles.deleteHasHistory")}</Alert>}
      {archived && <Alert tone="warning">{t("fleet.vehicles.archivedBanner")}</Alert>}
      {!canEdit && <Alert tone="info">{t("form.readOnly")}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t("fleet.photos.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <PhotoManager
            locale={locale}
            vehicleId={vehicle.id}
            vehicleName={name}
            photos={images.map((i) => ({ id: i.id, storage_path: i.storage_path, is_cover: i.is_cover }))}
            labels={photoLabels(t)}
            readOnly={!canEdit || archived}
          />
        </CardContent>
      </Card>

      <VehicleForm
        locale={locale}
        vehicle={vehicle}
        categories={categories.map((c) => ({ id: c.id, label: localized(c.name, locale) }))}
        labels={vehicleFormLabels(t)}
        readOnly={!canEdit || archived}
      />
    </div>
  );
}
