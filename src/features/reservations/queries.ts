import "server-only";
import { createClient } from "@/lib/supabase/server";
import { parseTstzRange } from "@/lib/pg-range";
import type { BlockKind, I18nText, ReservationSource, ReservationStatus } from "@/types/database";

/**
 * Staff-side reservation data. Every query runs with the staff member's own
 * session: Row Level Security decides what is visible.
 */

export const RESERVATION_STATUSES: ReservationStatus[] = [
  "pending",
  "confirmed",
  "active",
  "completed",
  "rejected",
  "cancelled",
  "no_show",
];

export type ReservationRow = {
  id: string;
  reference: string;
  status: ReservationStatus;
  source: ReservationSource;
  startAt: string;
  endAt: string;
  days: number;
  totalMad: number;
  createdAt: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerBlacklisted: boolean;
  vehicle: string;
  plate: string;
};

const PAGE_SIZE = 50;
const REFERENCE = /^(CRP-)?[2-9A-HJKMNP-Z]{6}$/i;

/** Keep letters (any script), digits, spaces, + and - : safe inside PostgREST filters. */
const sanitize = (q?: string) => (q ?? "").replace(/[^\p{L}\p{N}\s+-]/gu, " ").trim().slice(0, 60);

export async function listReservations({
  status,
  q,
  page = 1,
}: {
  status?: ReservationStatus;
  q?: string;
  page?: number;
}): Promise<{ rows: ReservationRow[]; total: number; pageSize: number }> {
  const supabase = await createClient();
  const search = sanitize(q);
  const byReference = REFERENCE.test(search.replace(/\s/g, ""));
  const customerJoin = search && !byReference ? "customers!inner" : "customers";

  let query = supabase
    .from("reservations")
    .select(
      `id, reference, status, source, start_at, end_at, rental_days, total_mad, created_at, customer_id, ${customerJoin}(full_name, phone, is_blacklisted), vehicles(brand, model, year, plate_number)`,
      { count: "exact" },
    );
  if (status) query = query.eq("status", status);
  if (search) {
    if (byReference) {
      const ref = search.replace(/\s/g, "").toUpperCase();
      query = query.eq("reference", ref.startsWith("CRP-") ? ref : `CRP-${ref}`);
    } else {
      const digits = search.replace(/[^\d+]/g, "");
      const filters = [`full_name.ilike.%${search}%`];
      if (digits.length >= 4) filters.push(`phone.ilike.%${digits.replace(/^0/, "")}%`);
      query = query.or(filters.join(","), { referencedTable: "customers" });
    }
  }
  // Requests to handle: soonest first. Otherwise: most recent first.
  query =
    status === "pending" || status === "confirmed" || status === "active"
      ? query.order("start_at", { ascending: true })
      : query.order("created_at", { ascending: false });

  const from = (Math.max(page, 1) - 1) * PAGE_SIZE;
  const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error(`listReservations: ${error.message}`);

  const rows = (data ?? []).map((r) => {
    const c = r.customers as unknown as { full_name: string; phone: string; is_blacklisted: boolean } | null;
    const v = r.vehicles as unknown as { brand: string; model: string; year: number; plate_number: string } | null;
    return {
      id: r.id,
      reference: r.reference,
      status: r.status,
      source: r.source,
      startAt: r.start_at,
      endAt: r.end_at,
      days: r.rental_days,
      totalMad: Number(r.total_mad),
      createdAt: r.created_at,
      customerId: r.customer_id,
      customerName: c?.full_name ?? "—",
      customerPhone: c?.phone ?? "",
      customerBlacklisted: c?.is_blacklisted ?? false,
      vehicle: v ? `${v.brand} ${v.model} ${v.year}` : "—",
      plate: v?.plate_number ?? "",
    };
  });
  return { rows, total: count ?? 0, pageSize: PAGE_SIZE };
}

export async function countByStatus(): Promise<Record<ReservationStatus | "all", number>> {
  const supabase = await createClient();
  const results = await Promise.all(
    RESERVATION_STATUSES.map((s) =>
      supabase.from("reservations").select("id", { count: "exact", head: true }).eq("status", s),
    ),
  );
  const counts = Object.fromEntries(RESERVATION_STATUSES.map((s, i) => [s, results[i].count ?? 0])) as Record<
    ReservationStatus,
    number
  >;
  return { ...counts, all: Object.values(counts).reduce((a, b) => a + b, 0) };
}

export type ReservationDetail = Awaited<ReturnType<typeof getReservation>>;

export async function getReservation(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reservations")
    .select(
      "*, customers(*), vehicles(id, slug, brand, model, year, plate_number, status), pickup:locations!reservations_pickup_location_id_fkey(name, type, city), dropoff:locations!reservations_return_location_id_fkey(name, type, city), reservation_extras(quantity, unit_price_mad, total_mad, extras(name, pricing))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getReservation: ${error.message}`);
  if (!data) return null;

  const [{ data: history }, { data: staff }, availability] = await Promise.all([
    supabase
      .from("reservation_status_history")
      .select("from_status, to_status, note, created_at, changed_by")
      .eq("reservation_id", id)
      .order("created_at"),
    supabase.from("staff_profiles").select("id, full_name"),
    data.status === "pending"
      ? supabase.rpc("is_vehicle_available", {
          p_vehicle_id: data.vehicle_id,
          p_start_at: data.start_at,
          p_end_at: data.end_at,
        })
      : Promise.resolve({ data: true }),
  ]);
  const names = new Map((staff ?? []).map((s) => [s.id, s.full_name]));

  return {
    ...data,
    customer: data.customers as unknown as import("@/types/database").Customer,
    vehicle: data.vehicles as unknown as { id: string; slug: string; brand: string; model: string; year: number; plate_number: string; status: string },
    pickup: data.pickup as unknown as { name: I18nText; type: string; city: string } | null,
    dropoff: data.dropoff as unknown as { name: I18nText; type: string; city: string } | null,
    extras: (data.reservation_extras ?? []) as unknown as {
      quantity: number;
      unit_price_mad: number;
      total_mad: number;
      extras: { name: I18nText; pricing: string } | null;
    }[],
    history: (history ?? []).map((h) => ({ ...h, by: h.changed_by ? (names.get(h.changed_by) ?? null) : null })),
    decidedBy: data.decided_by ? (names.get(data.decided_by) ?? null) : null,
    /** A pending request whose car is already taken on those dates. */
    conflict: data.status === "pending" && availability.data === false,
  };
}

// --- Calendar ----------------------------------------------------------------

export type CalendarEvent = {
  id: string;
  vehicleId: string;
  start: string;
  end: string;
  kind: "booking" | "pending" | BlockKind;
  status?: ReservationStatus;
  reservationId?: string;
  reference?: string;
  label: string;
};

export async function getCalendar(fromIso: string, toIso: string, vehicleId?: string) {
  const supabase = await createClient();
  const range = `[${fromIso},${toIso})`;

  let vehicles = supabase
    .from("vehicles")
    .select("id, brand, model, year, plate_number, status")
    .is("deleted_at", null)
    .neq("status", "retired")
    .order("sort_order")
    .order("brand");
  if (vehicleId) vehicles = vehicles.eq("id", vehicleId);

  let blocks = supabase
    .from("availability_blocks")
    .select("id, vehicle_id, period, kind, reason, note, reservation_id, reservations(reference, status, customers(full_name))")
    .overlaps("period", range);
  if (vehicleId) blocks = blocks.eq("vehicle_id", vehicleId);

  let pending = supabase
    .from("reservations")
    .select("id, vehicle_id, reference, start_at, end_at, customers(full_name)")
    .eq("status", "pending")
    .lt("start_at", toIso)
    .gt("end_at", fromIso);
  if (vehicleId) pending = pending.eq("vehicle_id", vehicleId);

  const [v, b, p] = await Promise.all([vehicles, blocks, pending]);
  for (const r of [v, b, p]) if (r.error) throw new Error(`getCalendar: ${r.error.message}`);

  const events: CalendarEvent[] = [];
  for (const block of b.data ?? []) {
    const period = parseTstzRange(block.period);
    if (!period) continue;
    const res = block.reservations as unknown as { reference: string; status: ReservationStatus; customers: { full_name: string } | null } | null;
    events.push({
      id: block.id,
      vehicleId: block.vehicle_id,
      ...period,
      kind: block.kind === "reservation" ? "booking" : block.kind,
      status: res?.status,
      reservationId: block.reservation_id ?? undefined,
      reference: res?.reference,
      label: res ? `${res.reference} · ${res.customers?.full_name ?? ""}` : (block.reason ?? block.note ?? ""),
    });
  }
  for (const r of p.data ?? []) {
    const c = r.customers as unknown as { full_name: string } | null;
    events.push({
      id: r.id,
      vehicleId: r.vehicle_id,
      start: r.start_at,
      end: r.end_at,
      kind: "pending",
      status: "pending",
      reservationId: r.id,
      reference: r.reference,
      label: `${r.reference} · ${c?.full_name ?? ""}`,
    });
  }

  return {
    vehicles: (v.data ?? []).map((x) => ({
      id: x.id,
      name: `${x.brand} ${x.model} ${x.year}`,
      plate: x.plate_number,
      inMaintenance: x.status === "maintenance",
    })),
    events,
  };
}

// --- Maintenance -------------------------------------------------------------

export async function listMaintenance() {
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("availability_blocks")
    .select("id, vehicle_id, period, kind, reason, note, created_at, vehicles(brand, model, year, plate_number)")
    .neq("kind", "reservation")
    .overlaps("period", `[${since},infinity)`)
    .order("period");
  if (error) throw new Error(`listMaintenance: ${error.message}`);
  const now = Date.now();
  return (data ?? []).map((b) => {
    const period = parseTstzRange(b.period);
    const v = b.vehicles as unknown as { brand: string; model: string; year: number; plate_number: string } | null;
    return {
      id: b.id,
      vehicleId: b.vehicle_id,
      kind: b.kind,
      reason: b.reason,
      note: b.note,
      start: period?.start ?? "",
      end: period?.end ?? "",
      vehicle: v ? `${v.brand} ${v.model} ${v.year}` : "—",
      plate: v?.plate_number ?? "",
      phase: (!period ? "past" : new Date(period.end).getTime() < now ? "past" : new Date(period.start).getTime() <= now ? "current" : "upcoming") as "past" | "current" | "upcoming",
    };
  });
}

export async function listCustomerOptions() {
  const supabase = await createClient();
  const { data } = await supabase.from("customers").select("id, full_name, phone, is_blacklisted").order("full_name").limit(1000);
  return data ?? [];
}
