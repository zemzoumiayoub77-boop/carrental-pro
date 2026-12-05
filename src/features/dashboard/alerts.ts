import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { VehicleAlert } from "@/types/database";

export type AlertLevel = "overdue" | "soon" | "upcoming";

export type VehicleAlertView = VehicleAlert & { level: AlertLevel };

/**
 * Overdue: date passed or mileage reached. Soon: within 7 days (or < 1,000 km
 * from the oil change). Upcoming: within 30 days.
 */
export function alertLevel(a: Pick<VehicleAlert, "days_left" | "due_km" | "mileage_km">): AlertLevel {
  const kmOverdue = a.due_km != null && a.mileage_km >= a.due_km;
  if (kmOverdue || (a.days_left != null && a.days_left < 0)) return "overdue";
  const kmSoon = a.due_km != null && a.mileage_km >= a.due_km - 1000;
  if (kmSoon || (a.days_left != null && a.days_left <= 7)) return "soon";
  return "upcoming";
}

/** Papers and maintenance due within 30 days, worst first (staff only). */
export async function getVehicleAlerts(): Promise<VehicleAlertView[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("vehicle_alerts");
  if (error) {
    console.error("[alerts] vehicle_alerts failed", error.code, error.message);
    return [];
  }
  const rank: Record<AlertLevel, number> = { overdue: 0, soon: 1, upcoming: 2 };
  return ((data ?? []) as VehicleAlert[])
    .map((a) => ({ ...a, level: alertLevel(a) }))
    .sort((x, y) => rank[x.level] - rank[y.level] || (x.days_left ?? 0) - (y.days_left ?? 0));
}

/** Badge counts for the menu: urgent vehicle alerts and pending requests. */
export async function getNavBadges() {
  const supabase = await createClient();
  const [alerts, pending] = await Promise.all([
    getVehicleAlerts(),
    supabase.from("reservations").select("id", { count: "exact", head: true }).eq("status", "pending").gte("end_at", new Date().toISOString()),
  ]);
  return {
    vehicles: alerts.filter((a) => a.level !== "upcoming").length,
    reservations: pending.count ?? 0,
  };
}
