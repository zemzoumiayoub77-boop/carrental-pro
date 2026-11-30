import "server-only";
import { createClient } from "@/lib/supabase/server";
import { formatPlate } from "@/lib/format";
import { fromDateRange } from "./schemas";

async function db() {
  return createClient();
}

function check<T>(label: string, result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data as T;
}

export async function listCategoriesWithCounts() {
  const supabase = await db();
  const data = check(
    "categories",
    await supabase.from("vehicle_categories").select("*, vehicles(count)").order("sort_order").order("slug"),
  );
  return data.map(({ vehicles, ...c }) => ({ ...c, vehicleCount: (vehicles as unknown as { count: number }[])[0]?.count ?? 0 }));
}

export async function listLocations() {
  const supabase = await db();
  return check("locations", await supabase.from("locations").select("*").order("sort_order").order("city"));
}

export async function listExtras() {
  const supabase = await db();
  return check("extras", await supabase.from("extras").select("*").order("sort_order").order("code"));
}

export async function listSeasons() {
  const supabase = await db();
  const data = check(
    "seasons",
    await supabase
      .from("seasonal_rates")
      .select("*, vehicle_categories(name), vehicles(brand, model, year)")
      .order("period"),
  );
  return data.map(({ vehicle_categories, vehicles, ...s }) => {
    const range = fromDateRange(s.period);
    return {
      ...s,
      from: range?.from ?? "",
      to: range?.to ?? "",
      categoryName: vehicle_categories?.name ?? null,
      vehicleName: vehicles ? `${vehicles.brand} ${vehicles.model} ${vehicles.year}` : null,
      adjustment_percent: s.adjustment_percent === null ? null : Number(s.adjustment_percent),
      daily_rate_mad: s.daily_rate_mad === null ? null : Number(s.daily_rate_mad),
    };
  });
}

export async function listDiscounts() {
  const supabase = await db();
  return check("discounts", await supabase.from("duration_discounts").select("*").order("min_days"));
}

export async function listVehicleOptions() {
  const supabase = await db();
  const data = check(
    "vehicles",
    await supabase.from("vehicles").select("id, brand, model, year, plate_number").is("deleted_at", null).order("brand"),
  );
  return data.map((v) => ({ id: v.id, label: `${v.brand} ${v.model} ${v.year} · ${formatPlate(v.plate_number)}` }));
}
