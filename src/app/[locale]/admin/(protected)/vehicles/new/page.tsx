import { Suspense } from "react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { localized } from "@/lib/format";
import { listCategories } from "@/features/fleet/vehicles/queries";
import { vehicleFormLabels } from "@/features/fleet/vehicles/labels";
import { VehicleForm } from "@/features/fleet/vehicles/components/vehicle-form";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function NewVehiclePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewVehicle />
    </Suspense>
  );
}

async function NewVehicle() {
  const staff = await requireStaff();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;
  const locale = await getLocale();
  const t = await getT();
  const categories = await listCategories();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("fleet.vehicles.newTitle")}
        back={{ href: `/${locale}/admin/vehicles`, label: t("fleet.vehicles.back") }}
      />
      <Alert tone="info">{t("fleet.vehicles.newHint")}</Alert>
      <VehicleForm
        locale={locale}
        categories={categories.map((c) => ({ id: c.id, label: localized(c.name, locale) }))}
        labels={vehicleFormLabels(t)}
      />
    </div>
  );
}
