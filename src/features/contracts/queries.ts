import "server-only";
import { createClient } from "@/lib/supabase/server";
import { agencyLogoUrl } from "@/lib/storage";
import type { CompanySettings, Contract, Customer, I18nText } from "@/types/database";

/**
 * Rental contracts. Staff pages read with the staff session (RLS: staff only).
 * The public share page reads with the service-role client, and only after
 * the share token was validated by contract_id_by_token().
 */

export const CONTRACT_FILES_BUCKET = "contract-files";
type Db = Pick<Awaited<ReturnType<typeof createClient>>, "from" | "storage">;

/** Contract number + signature state of a reservation (reservation page card). */
export async function getContractSummary(reservationId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("contracts")
    .select("id, number, signed_at")
    .eq("reservation_id", reservationId)
    .maybeSingle();
  return data;
}

export type ContractDocumentData = NonNullable<Awaited<ReturnType<typeof loadContract>>>;

async function signedUrls(db: Db, paths: string[]) {
  if (paths.length === 0) return new Map<string, string>();
  const { data } = await db.storage.from(CONTRACT_FILES_BUCKET).createSignedUrls(paths, 900);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl]));
}

/** Everything the contract page / printed document needs. */
export async function loadContract(db: Db, contractId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(contractId)) return null;
  const { data: c, error } = await db.from("contracts").select("*").eq("id", contractId).maybeSingle();
  if (error) throw new Error(`loadContract: ${error.message}`);
  if (!c) return null;
  const contract = c as Contract;

  const [res, settings, summary] = await Promise.all([
    db
      .from("reservations")
      .select(
        "id, reference, status, locale, start_at, end_at, rental_days, daily_rate_mad, subtotal_mad, discount_mad, fees_mad, total_mad, deposit_mad, customers(*), vehicles(id, brand, model, year, plate_number, color, fuel_type, transmission, mileage_km), pickup:locations!reservations_pickup_location_id_fkey(name), dropoff:locations!reservations_return_location_id_fkey(name), reservation_extras(quantity, total_mad, extras(name))",
      )
      .eq("id", contract.reservation_id)
      .single(),
    db.from("company_settings").select("*").single(),
    db.from("reservation_payment_summary").select("*").eq("reservation_id", contract.reservation_id).maybeSingle(),
  ]);
  if (res.error) throw new Error(`loadContract: ${res.error.message}`);
  if (settings.error) throw new Error(`loadContract: ${settings.error.message}`);
  const company = settings.data as CompanySettings;
  const r = res.data;

  const paths = [...contract.photos, ...(contract.signature_path ? [contract.signature_path] : []), ...(company.stamp_path ? [company.stamp_path] : [])];
  const urls = await signedUrls(db, paths);

  return {
    contract,
    reservation: {
      id: r.id,
      reference: r.reference,
      status: r.status,
      locale: r.locale,
      startAt: r.start_at,
      endAt: r.end_at,
      days: r.rental_days,
      dailyRate: Number(r.daily_rate_mad),
      subtotal: Number(r.subtotal_mad),
      discount: Number(r.discount_mad),
      fees: Number(r.fees_mad),
      total: Number(r.total_mad),
      deposit: Number(r.deposit_mad),
      pickup: (r.pickup as unknown as { name: I18nText } | null)?.name ?? null,
      dropoff: (r.dropoff as unknown as { name: I18nText } | null)?.name ?? null,
      extras: ((r.reservation_extras ?? []) as unknown as { quantity: number; total_mad: number; extras: { name: I18nText } | null }[]).map(
        (x) => ({ name: x.extras?.name ?? null, quantity: x.quantity, total: Number(x.total_mad) }),
      ),
    },
    customer: r.customers as unknown as Customer,
    vehicle: r.vehicles as unknown as {
      id: string;
      brand: string;
      model: string;
      year: number;
      plate_number: string;
      color: string | null;
      fuel_type: string;
      transmission: string;
      mileage_km: number;
    },
    company: {
      name: company.company_name,
      phone: company.phone,
      email: company.email,
      address: company.address,
      city: company.city,
      rc: company.legal_rc,
      ice: company.legal_ice,
      if: company.legal_if,
      patente: company.legal_patente,
      terms: company.contract_terms ?? {},
      logoUrl: company.logo_path ? agencyLogoUrl(company.logo_path) : null,
      stampUrl: company.stamp_path ? (urls.get(company.stamp_path) ?? null) : null,
    },
    paid: summary.data ? Number(summary.data.paid_mad) : 0,
    balance: summary.data ? Number(summary.data.balance_mad) : Number(r.total_mad),
    depositHeld: summary.data ? Number(summary.data.deposit_held_mad) : 0,
    photos: contract.photos.map((p) => ({ path: p, url: urls.get(p) ?? null })),
    signatureUrl: contract.signature_path ? (urls.get(contract.signature_path) ?? null) : null,
  };
}

/** Staff view (RLS applies). */
export async function getContract(contractId: string) {
  return loadContract(await createClient(), contractId);
}

