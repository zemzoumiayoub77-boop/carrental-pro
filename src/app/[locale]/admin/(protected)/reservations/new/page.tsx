import { Suspense } from "react";
import { connection } from "next/server";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { localized } from "@/lib/format";
import { companyToday } from "@/features/public/search";
import { listCustomerOptions } from "@/features/reservations/queries";
import { operationsMessages } from "@/features/reservations/messages";
import { listLocations, listVehicleOptions } from "@/features/fleet/catalogue/queries";
import { StaffBookingForm } from "@/features/reservations/components/staff-booking-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function NewReservationPage({ searchParams }: PageProps<"/[locale]/admin/reservations/new">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewReservation searchParams={searchParams} />
    </Suspense>
  );
}

async function NewReservation({ searchParams }: { searchParams: PageProps<"/[locale]/admin/reservations/new">["searchParams"] }) {
  const staff = await requireStaff();
  await connection();
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const [vehicles, customers, locations, messages] = await Promise.all([
    listVehicleOptions(),
    listCustomerOptions(),
    listLocations(),
    operationsMessages(locale),
  ]);
  const today = companyToday();
  const inThree = new Date(`${today}T12:00:00Z`);
  inThree.setUTCDate(inThree.getUTCDate() + 3);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("reservations.form.title")}
        description={t("reservations.form.subtitle")}
        back={{ href: `/${locale}/admin/reservations`, label: t("reservations.back") }}
      />
      <StaffBookingForm
        locale={locale}
        messages={messages}
        vehicles={vehicles}
        customers={customers}
        locations={locations.filter((l) => l.is_active).map((l) => ({ id: l.id, label: localized(l.name, locale) }))}
        canSetPrice={hasRole(staff, ROLES.managers)}
        defaults={{
          vehicleId: typeof params.vehicle === "string" ? params.vehicle : undefined,
          from: today,
          to: inThree.toISOString().slice(0, 10),
        }}
      />
    </div>
  );
}
