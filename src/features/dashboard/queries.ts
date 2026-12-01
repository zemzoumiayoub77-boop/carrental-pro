import "server-only";
import { TZDate } from "@date-fns/tz";
import { addDays, startOfDay } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_TIMEZONE } from "@/i18n/config";
import type { I18nText, ReservationStatus } from "@/types/database";

/** Today's boundaries in Casablanca time, as UTC instants. */
function todayRange() {
  const start = startOfDay(new TZDate(Date.now(), COMPANY_TIMEZONE));
  return { from: start.toISOString(), to: addDays(start, 1).toISOString() };
}

export type PendingRequest = {
  id: string;
  reference: string;
  status: ReservationStatus;
  startAt: string;
  endAt: string;
  days: number;
  totalMad: number;
  createdAt: string;
  customerName: string;
  customerBlacklisted: boolean;
  vehicle: string;
  pickup: I18nText;
  /** Car already booked/in maintenance on those dates. */
  conflict: boolean;
};

/**
 * Dashboard figures. Runs with the staff member's own session, so RLS
 * applies: a user without access simply gets zeros, never someone else's data.
 */
export async function getDashboardData() {
  const supabase = await createClient();
  const today = todayRange();
  const nowIso = new Date().toISOString();
  const count = { count: "exact", head: true } as const;

  const [pending, pickups, returns, onRent, fleet, pendingList] = await Promise.all([
    supabase.from("reservations").select("id", count).eq("status", "pending").gte("end_at", nowIso),
    supabase
      .from("reservations")
      .select("id", count)
      .eq("status", "confirmed")
      .gte("start_at", today.from)
      .lt("start_at", today.to),
    supabase
      .from("reservations")
      .select("id", count)
      .eq("status", "active")
      .gte("end_at", today.from)
      .lt("end_at", today.to),
    supabase.from("reservations").select("id", count).eq("status", "active"),
    supabase.from("vehicles").select("id", count).eq("status", "active").is("deleted_at", null),
    supabase
      .from("reservations")
      .select(
        "id, reference, status, start_at, end_at, rental_days, total_mad, created_at, vehicle_id, customers(full_name, is_blacklisted), vehicles(brand, model), pickup:locations!reservations_pickup_location_id_fkey(name)",
      )
      .eq("status", "pending")
      .gte("end_at", nowIso)
      .order("start_at", { ascending: true })
      .limit(8),
  ]);

  const firstError = [pending, pickups, returns, onRent, fleet, pendingList].find((r) => r.error)?.error;
  if (firstError) throw new Error(`Dashboard query failed: ${firstError.message}`);

  const rows = pendingList.data ?? [];
  const availability = await Promise.all(
    rows.map((r) =>
      supabase.rpc("is_vehicle_available", { p_vehicle_id: r.vehicle_id, p_start_at: r.start_at, p_end_at: r.end_at }),
    ),
  );

  const requests: PendingRequest[] = rows.map((r, i) => ({
    id: r.id,
    reference: r.reference,
    status: r.status,
    startAt: r.start_at,
    endAt: r.end_at,
    days: r.rental_days,
    totalMad: Number(r.total_mad),
    createdAt: r.created_at,
    customerName: r.customers?.full_name ?? "—",
    customerBlacklisted: r.customers?.is_blacklisted ?? false,
    vehicle: r.vehicles ? `${r.vehicles.brand} ${r.vehicles.model}` : "—",
    pickup: r.pickup?.name ?? { fr: "—" },
    conflict: availability[i]?.data === false,
  }));

  const fleetSize = fleet.count ?? 0;
  const rented = onRent.count ?? 0;
  return {
    pending: pending.count ?? 0,
    pickupsToday: pickups.count ?? 0,
    returnsToday: returns.count ?? 0,
    onRent: rented,
    fleetSize,
    utilization: fleetSize ? Math.round((rented / fleetSize) * 100) : 0,
    requests,
  };
}

export type DashboardFinance = {
  monthly: { month: string; bookings: number; rentalDays: number; bookedMad: number; collectedMad: number }[];
  sources: { source: string; bookings: number; bookedMad: number }[];
  topVehicles: { vehicleId: string; label: string; rentalDays: number; bookedMad: number }[];
  utilizationMonth: number;
  toCollectMad: number;
  depositsHeldMad: number;
};

/**
 * Money and activity figures for managers, computed by the database from
 * real bookings and payments (dashboard_summary). Never estimated.
 */
export async function getDashboardFinance(months = 6): Promise<DashboardFinance> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_summary", { p_months: months });
  if (error) throw new Error(`dashboard_summary: ${error.message}`);
  const d = data as {
    monthly: { month: string; bookings: number; rental_days: number; booked_mad: number; collected_mad: number }[];
    sources: { source: string; bookings: number; booked_mad: number }[];
    top_vehicles: { vehicle_id: string; label: string; rental_days: number; booked_mad: number }[];
    utilization_month: number | null;
    to_collect_mad: number;
    deposits_held_mad: number;
  };
  return {
    monthly: d.monthly.map((m) => ({
      month: m.month,
      bookings: Number(m.bookings),
      rentalDays: Number(m.rental_days),
      bookedMad: Number(m.booked_mad),
      collectedMad: Number(m.collected_mad),
    })),
    sources: d.sources.map((s) => ({ source: s.source, bookings: Number(s.bookings), bookedMad: Number(s.booked_mad) })),
    topVehicles: d.top_vehicles.map((v) => ({
      vehicleId: v.vehicle_id,
      label: v.label,
      rentalDays: Number(v.rental_days),
      bookedMad: Number(v.booked_mad),
    })),
    utilizationMonth: Number(d.utilization_month ?? 0),
    toCollectMad: Number(d.to_collect_mad),
    depositsHeldMad: Number(d.deposits_held_mad),
  };
}
