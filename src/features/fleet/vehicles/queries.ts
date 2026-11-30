import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Vehicle, VehicleCategory, VehicleImage, VehicleStatus } from "@/types/database";

export type VehicleFilters = {
  q?: string;
  category?: string;
  status?: VehicleStatus | "archived";
};

export type VehicleListItem = Pick<
  Vehicle,
  | "id"
  | "brand"
  | "model"
  | "year"
  | "plate_number"
  | "status"
  | "is_published"
  | "is_featured"
  | "base_daily_rate_mad"
  | "transmission"
  | "fuel_type"
  | "deleted_at"
> & { category: VehicleCategory["name"] | null; coverPath: string | null };

/** Keep letters (any script), digits, spaces and dashes — safe inside PostgREST filters. */
function sanitizeSearch(q: string | undefined) {
  return (q ?? "").replace(/[^\p{L}\p{N}\s-]/gu, " ").trim().slice(0, 60);
}

const UUID = /^[0-9a-f-]{36}$/i;

export async function listVehicles(filters: VehicleFilters): Promise<VehicleListItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("vehicles")
    .select(
      "id, brand, model, year, plate_number, status, is_published, is_featured, base_daily_rate_mad, transmission, fuel_type, deleted_at, vehicle_categories(name), vehicle_images(storage_path, is_cover)",
    )
    .order("sort_order")
    .order("brand");

  if (filters.status === "archived") query = query.not("deleted_at", "is", null);
  else {
    query = query.is("deleted_at", null);
    if (filters.status) query = query.eq("status", filters.status);
  }
  if (filters.category && UUID.test(filters.category)) query = query.eq("category_id", filters.category);

  const q = sanitizeSearch(filters.q);
  if (q) {
    const like = `%${q}%`;
    query = query.or(`brand.ilike.${like},model.ilike.${like},plate_number.ilike.${like}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`listVehicles: ${error.message}`);

  return (data ?? []).map((v) => ({
    id: v.id,
    brand: v.brand,
    model: v.model,
    year: v.year,
    plate_number: v.plate_number,
    status: v.status,
    is_published: v.is_published,
    is_featured: v.is_featured,
    base_daily_rate_mad: Number(v.base_daily_rate_mad),
    transmission: v.transmission,
    fuel_type: v.fuel_type,
    deleted_at: v.deleted_at,
    category: v.vehicle_categories?.name ?? null,
    coverPath: v.vehicle_images?.find((i) => i.is_cover)?.storage_path ?? v.vehicle_images?.[0]?.storage_path ?? null,
  }));
}

export async function getVehicle(id: string): Promise<{ vehicle: Vehicle; images: VehicleImage[] } | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("vehicles").select("*, vehicle_images(*)").eq("id", id).maybeSingle();
  if (error) throw new Error(`getVehicle: ${error.message}`);
  if (!data) return null;
  const { vehicle_images, ...vehicle } = data;
  const images = [...(vehicle_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return { vehicle: vehicle as Vehicle, images };
}

export async function listCategories() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vehicle_categories").select("id, name, slug, sort_order").order("sort_order");
  if (error) throw new Error(`listCategories: ${error.message}`);
  return data ?? [];
}
