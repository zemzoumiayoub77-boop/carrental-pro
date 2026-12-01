import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { I18nText, ReservationStatus } from "@/types/database";
import type { RequestInput } from "./schemas";
import { LEGAL_VERSIONS } from "@/features/legal/versions";

/**
 * The only module allowed to write public reservation requests. It runs with
 * the server key and must be called AFTER validation, anti-bot check and
 * rate limiting (see actions.ts). Business rules are enforced by the database
 * function submit_reservation_request().
 */
export async function submitRequest(input: RequestInput, startIso: string, endIso: string, locale: string) {
  const { data, error } = await createAdminClient().rpc("submit_reservation_request", {
    p: {
      vehicle_id: input.vehicle_id,
      start_at: startIso,
      end_at: endIso,
      pickup_location_id: input.pickup_location_id,
      return_location_id: input.return_location_id,
      extras: input.extras,
      locale,
      consent: input.consent,
      message: input.message ?? null,
      flight_number: input.flight_number ?? null,
      customer: {
        full_name: input.full_name,
        phone: input.phone,
        whatsapp: input.phone,
        email: input.email ?? null,
        date_of_birth: input.date_of_birth,
        license_issued_on: input.license_issued_on ?? null,
        nationality: input.nationality ?? null,
      },
    },
  });
  const created = data as { id: string; reference: string; total_mad: number } | null;
  if (created) {
    // Remember which texts the customer accepted (consent checkbox).
    const { error: versionError } = await createAdminClient()
      .from("reservations")
      .update({ terms_version: LEGAL_VERSIONS.rental, privacy_version: LEGAL_VERSIONS.privacy })
      .eq("id", created.id);
    if (versionError) console.error("[booking] could not store legal versions", versionError.code);
  }
  return { data: created, error };
}

export type RequestSummary = {
  id: string;
  reference: string;
  status: ReservationStatus;
  startAt: string;
  endAt: string;
  days: number;
  totalMad: number;
  depositMad: number;
  vehicle: string;
  pickup: I18nText;
  dropoff: I18nText;
  firstName: string;
  email: string | null;
  phone: string;
  locale: string;
  rejectionReason: string | null;
  extras: { name: I18nText; quantity: number; total: number }[];
};

/** Summary of a request for the confirmation page and e-mails (server only). */
export async function getRequestSummary(reference: string): Promise<RequestSummary | null> {
  const { data } = await createAdminClient()
    .from("reservations")
    .select(
      "id, reference, status, start_at, end_at, rental_days, total_mad, deposit_mad, locale, rejection_reason, customers(full_name, email, phone), vehicles(brand, model, year), pickup:locations!reservations_pickup_location_id_fkey(name), dropoff:locations!reservations_return_location_id_fkey(name), reservation_extras(quantity, total_mad, extras(name))",
    )
    .eq("reference", reference)
    .maybeSingle();
  if (!data) return null;
  const extras = (data.reservation_extras ?? []) as unknown as { quantity: number; total_mad: number; extras: { name: I18nText } | null }[];
  return {
    id: data.id,
    reference: data.reference,
    status: data.status,
    startAt: data.start_at,
    endAt: data.end_at,
    days: data.rental_days,
    totalMad: Number(data.total_mad),
    depositMad: Number(data.deposit_mad),
    vehicle: data.vehicles ? `${data.vehicles.brand} ${data.vehicles.model} ${data.vehicles.year}` : "—",
    pickup: data.pickup?.name ?? { fr: "—" },
    dropoff: data.dropoff?.name ?? { fr: "—" },
    firstName: (data.customers?.full_name ?? "").split(" ")[0],
    email: data.customers?.email ?? null,
    phone: data.customers?.phone ?? "",
    locale: data.locale,
    rejectionReason: data.rejection_reason,
    extras: extras.map((e) => ({ name: e.extras?.name ?? { fr: "—" }, quantity: e.quantity, total: Number(e.total_mad) })),
  };
}

export type LookupResult = {
  reference: string;
  status: ReservationStatus;
  start_at: string;
  end_at: string;
  vehicle: string;
  total_mad: number;
  first_name: string;
};

/** Status lookup: needs BOTH the reference and the phone number. */
export async function lookupRequest(reference: string, phone: string): Promise<LookupResult | null> {
  const { data } = await createAdminClient().rpc("lookup_reservation", { p_reference: reference, p_phone: phone });
  return (data as LookupResult | null) ?? null;
}
