"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, pickI18n, type ActionState } from "@/lib/form";
import { isValidVehicleImagePath, VEHICLE_IMAGES_BUCKET } from "@/lib/storage";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { CATALOGUE_TAG } from "../constants";
import { uuidSchema, vehicleSchema } from "./schemas";

async function context(formData: FormData) {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(ROLES.managers);
  return { locale, t, auth };
}

/** Create (no id) or update (id) a vehicle. */
export async function saveVehicleAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await context(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = vehicleSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const fieldErrors = fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") });
    for (const issue of parsed.error.issues) {
      if (issue.message === "pair") fieldErrors[String(issue.path[0])] = t("vehicles.longRentalPair");
    }
    return { error: t("form.fixErrors"), fieldErrors, values };
  }

  const d = parsed.data;
  // Explicit allow-list: nothing else from the form can reach the database.
  const row = {
    category_id: d.category_id,
    brand: d.brand,
    model: d.model,
    year: d.year,
    plate_number: d.plate_number,
    vin: d.vin ?? null,
    color: d.color ?? null,
    transmission: d.transmission,
    fuel_type: d.fuel_type,
    seats: d.seats,
    doors: d.doors,
    luggage: d.luggage,
    mileage_km: d.mileage_km,
    base_daily_rate_mad: d.base_daily_rate_mad,
    deposit_mad: d.deposit_mad,
    min_driver_age: d.min_driver_age,
    min_license_years: d.min_license_years,
    description: pickI18n(d, "description")!,
    features: d.features,
    status: d.status,
    is_published: d.is_published,
    is_featured: d.is_featured,
    included_km_per_day: d.included_km_per_day ?? null,
    long_rental_min_days: d.long_rental_min_days ?? null,
    long_rental_daily_rate_mad: d.long_rental_daily_rate_mad ?? null,
    insurance_expires_on: d.insurance_expires_on ?? null,
    inspection_due_on: d.inspection_due_on ?? null,
    vignette_expires_on: d.vignette_expires_on ?? null,
    registration_expires_on: d.registration_expires_on ?? null,
    oil_change_due_on: d.oil_change_due_on ?? null,
    oil_change_due_km: d.oil_change_due_km ?? null,
  };

  const id = formData.get("id");
  if (id) {
    const vehicleId = uuidSchema.safeParse(id);
    if (!vehicleId.success) return { error: t("errors.generic"), values };
    const { error } = await auth.supabase.from("vehicles").update(row).eq("id", vehicleId.data);
    if (error) {
      const e = toUserFacingError(error);
      return { error: t(e.key, e.values), values };
    }
    updateTag(CATALOGUE_TAG);
    return { success: t("form.saved") };
  }

  const { data, error } = await auth.supabase.from("vehicles").insert(row).select("id").single();
  if (error || !data) {
    const e = toUserFacingError(error);
    return { error: t(e.key, e.values), values };
  }
  updateTag(CATALOGUE_TAG);
  redirect(`/${locale}/admin/vehicles/${data.id}?created=1`);
}

/**
 * Permanent delete (owner only, RLS): only for a car that never had a booking —
 * otherwise its history must stay, and the car is archived instead.
 */
export async function deleteVehicleAction(formData: FormData) {
  const locale = parseLocale(formData.get("locale"));
  const auth = await authorizeAction(ROLES.owner);
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!auth || !id.success) redirect(`/${locale}/admin/vehicles?error=forbidden`);

  const { count } = await auth.supabase
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .eq("vehicle_id", id.data);
  if ((count ?? 0) > 0) redirect(`/${locale}/admin/vehicles/${id.data}?error=has_history`);

  const { data: images } = await auth.supabase.from("vehicle_images").select("storage_path").eq("vehicle_id", id.data);
  const { error } = await auth.supabase.from("vehicles").delete().eq("id", id.data);
  if (error) redirect(`/${locale}/admin/vehicles/${id.data}?error=generic`);
  if (images?.length) await auth.supabase.storage.from(VEHICLE_IMAGES_BUCKET).remove(images.map((i) => i.storage_path));
  updateTag(CATALOGUE_TAG);
  redirect(`/${locale}/admin/vehicles?deleted=1`);
}

export async function archiveVehicleAction(formData: FormData) {
  const { locale, auth } = await context(formData);
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!auth || !id.success) redirect(`/${locale}/admin/vehicles?error=forbidden`);

  const restore = formData.get("restore") === "1";
  const { error } = await auth.supabase
    .from("vehicles")
    .update({ deleted_at: restore ? null : new Date().toISOString() })
    .eq("id", id.data);

  if (error) {
    const code = error.code === "P0001" && error.message === "vehicle_has_bookings" ? "has_bookings" : "generic";
    redirect(`/${locale}/admin/vehicles/${id.data}?error=${code}`);
  }
  updateTag(CATALOGUE_TAG);
  redirect(restore ? `/${locale}/admin/vehicles/${id.data}?restored=1` : `/${locale}/admin/vehicles?archived=1`);
}

// --- Photos ----------------------------------------------------------------
// The browser uploads the compressed file straight to Storage (managers only,
// enforced by Storage policies); these actions record and organise it.

type PhotoResult = { ok: boolean; error?: string };

export async function registerVehicleImageAction(
  locale: string,
  vehicleId: string,
  storagePath: string,
): Promise<PhotoResult> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  if (!uuidSchema.safeParse(vehicleId).success || !isValidVehicleImagePath(storagePath, vehicleId)) {
    return { ok: false, error: t("errors.invalid_images") };
  }
  const { error } = await auth.supabase.from("vehicle_images").insert({ vehicle_id: vehicleId, storage_path: storagePath });
  if (error) {
    await auth.supabase.storage.from(VEHICLE_IMAGES_BUCKET).remove([storagePath]);
    const e = toUserFacingError(error);
    return { ok: false, error: t(e.key, e.values) };
  }
  updateTag(CATALOGUE_TAG);
  return { ok: true };
}

export async function vehicleImageAction(
  locale: string,
  input: { op: "cover" | "delete"; imageId: string } | { op: "reorder"; vehicleId: string; imageIds: string[] },
): Promise<PhotoResult> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { ok: false, error: t("errors.forbidden") };

  let error: { code?: string; message?: string; details?: string | null } | null = null;

  if (input.op === "reorder") {
    const ids = uuidSchema.array().max(50).safeParse(input.imageIds);
    if (!uuidSchema.safeParse(input.vehicleId).success || !ids.success) return { ok: false, error: t("errors.invalid_images") };
    ({ error } = await auth.supabase.rpc("reorder_vehicle_images", { p_vehicle_id: input.vehicleId, p_image_ids: ids.data }));
  } else {
    if (!uuidSchema.safeParse(input.imageId).success) return { ok: false, error: t("errors.image_not_found") };
    if (input.op === "cover") {
      ({ error } = await auth.supabase.rpc("set_vehicle_cover", { p_image_id: input.imageId }));
    } else {
      const { data, error: delError } = await auth.supabase
        .from("vehicle_images")
        .delete()
        .eq("id", input.imageId)
        .select("storage_path")
        .maybeSingle();
      error = delError;
      if (!error && !data) error = { code: "42501" };
      if (data) await auth.supabase.storage.from(VEHICLE_IMAGES_BUCKET).remove([data.storage_path]);
    }
  }

  if (error) {
    const e = toUserFacingError(error);
    return { ok: false, error: t(e.key, e.values) };
  }
  updateTag(CATALOGUE_TAG);
  return { ok: true };
}
