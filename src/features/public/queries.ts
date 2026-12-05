import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/env";
import { site } from "@/config/site";
import { CATALOGUE_TAG } from "@/features/fleet/constants";
import type { FuelType, I18nText, Transmission, VehicleStatus } from "@/types/database";

/**
 * Public website data. Everything here runs as the anonymous role (RLS:
 * published vehicles only, no plate numbers) and is cached:
 *  - catalogue: tag "catalogue", refreshed instantly by admin edits (updateTag)
 *  - availability: tag "availability", short lifetime
 * If the database is not configured (e.g. a build without env), functions
 * return empty data instead of failing, so the site still renders.
 */

export const SETTINGS_TAG = "company-settings";
export const AVAILABILITY_TAG = "availability";

export type PublicCompany = {
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: I18nText;
  city: string;
  social: Partial<Record<"instagram" | "facebook" | "tiktok", string>>;
  minRentalDays: number;
  minNoticeHours: number;
  /** Opening-hours lines set by the owner; empty → the site shows its default text. */
  hours: I18nText[];
};

export async function getCompany(): Promise<PublicCompany> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("hours");
  const fallback: PublicCompany = {
    name: site.name,
    phone: site.phone,
    whatsapp: site.whatsapp,
    email: site.email,
    address: site.address,
    city: site.city,
    social: site.social,
    minRentalDays: 1,
    minNoticeHours: 3,
    hours: [],
  };
  if (!isSupabaseConfigured()) return fallback;
  const { data } = await createPublicClient()
    .from("company_settings")
    .select("company_name, phone, whatsapp_number, email, address, city, social_links, opening_hours, min_rental_days, min_notice_hours")
    .maybeSingle();
  if (!data) return fallback;
  return {
    name: data.company_name,
    phone: data.phone,
    whatsapp: data.whatsapp_number,
    email: data.email,
    address: data.address,
    city: data.city,
    social: data.social_links,
    minRentalDays: data.min_rental_days,
    minNoticeHours: data.min_notice_hours,
    hours: Array.isArray(data.opening_hours?.lines) ? data.opening_hours.lines.filter((l) => l && typeof l.fr === "string") : [],
  };
}

export type PublicVehicle = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  year: number;
  categoryId: string;
  category: I18nText | null;
  categorySlug: string | null;
  transmission: Transmission;
  fuel: FuelType;
  seats: number;
  doors: number;
  luggage: number;
  hasAc: boolean;
  dailyRate: number;
  deposit: number;
  minDriverAge: number;
  minLicenseYears: number;
  description: I18nText;
  features: string[];
  status: VehicleStatus;
  featured: boolean;
  images: string[];
  /** Kilometres included per day (null = unlimited / not stated). */
  includedKm: number | null;
  /** Optional cheaper daily price from a number of days (e.g. 7). */
  longRental: { minDays: number; dailyRate: number } | null;
};

const VEHICLE_COLUMNS =
  "id, slug, brand, model, year, category_id, transmission, fuel_type, seats, doors, luggage, has_ac, base_daily_rate_mad, deposit_mad, min_driver_age, min_license_years, description, features, status, is_featured, sort_order, included_km_per_day, long_rental_min_days, long_rental_daily_rate_mad, vehicle_categories(name, slug, sort_order), vehicle_images(storage_path, is_cover, sort_order)";

type VehicleRow = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  year: number;
  category_id: string;
  transmission: Transmission;
  fuel_type: FuelType;
  seats: number;
  doors: number;
  luggage: number;
  has_ac: boolean;
  base_daily_rate_mad: number;
  deposit_mad: number;
  min_driver_age: number;
  min_license_years: number;
  description: I18nText;
  features: string[];
  status: VehicleStatus;
  is_featured: boolean;
  included_km_per_day: number | null;
  long_rental_min_days: number | null;
  long_rental_daily_rate_mad: number | null;
  vehicle_categories: { name: I18nText; slug: string } | null;
  vehicle_images: { storage_path: string; is_cover: boolean; sort_order: number }[];
};

function toPublicVehicle(v: VehicleRow): PublicVehicle {
  const images = [...(v.vehicle_images ?? [])]
    .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)
    .map((i) => i.storage_path);
  return {
    id: v.id,
    slug: v.slug,
    brand: v.brand,
    model: v.model,
    year: v.year,
    categoryId: v.category_id,
    category: v.vehicle_categories?.name ?? null,
    categorySlug: v.vehicle_categories?.slug ?? null,
    transmission: v.transmission,
    fuel: v.fuel_type,
    seats: v.seats,
    doors: v.doors,
    luggage: v.luggage,
    hasAc: v.has_ac,
    dailyRate: Number(v.base_daily_rate_mad),
    deposit: Number(v.deposit_mad),
    minDriverAge: v.min_driver_age,
    minLicenseYears: v.min_license_years,
    description: v.description,
    features: v.features ?? [],
    status: v.status,
    featured: v.is_featured,
    images,
    includedKm: v.included_km_per_day,
    longRental:
      v.long_rental_min_days && v.long_rental_daily_rate_mad
        ? { minDays: v.long_rental_min_days, dailyRate: Number(v.long_rental_daily_rate_mad) }
        : null,
  };
}

/** All vehicles visible on the website (RLS: published, not archived/retired). */
export async function getPublicVehicles(): Promise<PublicVehicle[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await createPublicClient()
    .from("vehicles")
    .select(VEHICLE_COLUMNS)
    .order("sort_order")
    .order("base_daily_rate_mad");
  if (error) throw new Error(`getPublicVehicles: ${error.message}`);
  return ((data ?? []) as unknown as VehicleRow[]).map(toPublicVehicle);
}

export async function getPublicVehicle(slug: string): Promise<PublicVehicle | null> {
  const all = await getPublicVehicles();
  return all.find((v) => v.slug === slug) ?? null;
}

export async function getPublicCategories(): Promise<{ id: string; slug: string; name: I18nText }[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");
  if (!isSupabaseConfigured()) return [];
  const { data } = await createPublicClient().from("vehicle_categories").select("id, slug, name").order("sort_order");
  return data ?? [];
}

export async function getPublicLocations() {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");
  if (!isSupabaseConfigured()) return [];
  const { data } = await createPublicClient()
    .from("locations")
    .select("id, name, type, city, address, pickup_fee_mad, return_fee_mad")
    .eq("is_active", true)
    .order("sort_order");
  return (data ?? []).map((l) => ({ ...l, pickup_fee_mad: Number(l.pickup_fee_mad), return_fee_mad: Number(l.return_fee_mad) }));
}

export async function getDurationDiscounts() {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");
  if (!isSupabaseConfigured()) return [];
  const { data } = await createPublicClient().from("duration_discounts").select("min_days, percent").order("min_days");
  return (data ?? []).map((d) => ({ minDays: d.min_days, percent: Number(d.percent) }));
}

/** Occupied ranges (no customer data). Cached briefly: bookings change often. */
export async function getBusyRanges(vehicleId: string, fromIso: string, toIso: string) {
  "use cache";
  cacheTag(AVAILABILITY_TAG, `availability:${vehicleId}`);
  cacheLife("minutes");
  if (!isSupabaseConfigured()) return [];
  const { data } = await createPublicClient().rpc("get_vehicle_busy_ranges", {
    p_vehicle_id: vehicleId,
    p_from: fromIso,
    p_to: toIso,
  });
  return data ?? [];
}

/** Vehicles free for the whole period (request-time, never cached). */
export async function getAvailableVehicleIds(startIso: string, endIso: string): Promise<Set<string>> {
  if (!isSupabaseConfigured()) return new Set();
  const { data, error } = await createPublicClient().rpc("search_available_vehicles", {
    p_start_at: startIso,
    p_end_at: endIso,
  });
  if (error) throw new Error(`getAvailableVehicleIds: ${error.message}`);
  return new Set(data ?? []);
}

export type FleetState = { state: "available" | "rented" | "maintenance"; until: string | null };

/** Current state of each published vehicle (no customer data). Cached briefly. */
export async function getFleetStatus(): Promise<Record<string, FleetState>> {
  "use cache";
  cacheTag(AVAILABILITY_TAG);
  cacheLife("minutes");
  if (!isSupabaseConfigured()) return {};
  const { data } = await createPublicClient({ noStore: true }).rpc("public_fleet_status");
  return Object.fromEntries((data ?? []).map((r) => [r.vehicle_id, { state: r.state, until: r.until }]));
}
