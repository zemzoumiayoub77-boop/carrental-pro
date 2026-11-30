"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import type { z } from "zod";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, pickI18n, type ActionState } from "@/lib/form";
import { getTranslator } from "@/i18n/messages";
import type { MessageKey, Translator } from "@/i18n/translator";
import { parseLocale } from "@/features/auth/schemas";
import { CATALOGUE_TAG } from "../constants";
import { uuidSchema } from "../vehicles/schemas";
import {
  categorySchema,
  discountSchema,
  extraSchema,
  locationSchema,
  seasonSchema,
  slugify,
  toDateRange,
} from "./schemas";

type Section = "categories" | "locations" | "extras" | "pricing";
type DbError = { code?: string; message?: string; details?: string | null } | null;
type Overrides = Parameters<typeof toUserFacingError>[1];

async function context(formData: FormData) {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(ROLES.managers);
  return { locale, t, auth };
}

function invalid(t: Translator, error: z.ZodError, values: Record<string, string>): ActionState {
  const fieldErrors = fieldErrorsFrom(error, { required: t("form.required"), invalid: t("form.invalid") });
  for (const issue of error.issues) {
    if (issue.message === "end_before_start") fieldErrors.ends_on = t("fleet.pricing.endBeforeStart");
  }
  return { error: t("form.fixErrors"), fieldErrors, values };
}

function dbFailure(t: Translator, error: DbError, values: Record<string, string>, overrides?: Overrides): ActionState {
  const e = toUserFacingError(error, overrides);
  return { error: t(e.key, e.values), values };
}

function done(locale: string, section: Section): never {
  updateTag(CATALOGUE_TAG);
  redirect(`/${locale}/admin/${section}?saved=1`);
}

/** Shared save flow: authorize → validate → insert or update → back to the list. */
async function save<S extends z.ZodType>(
  formData: FormData,
  section: Section,
  schema: S,
  write: (
    auth: NonNullable<Awaited<ReturnType<typeof authorizeAction>>>,
    data: z.infer<S>,
    id: string | null,
  ) => Promise<DbError>,
  overrides?: Overrides,
): Promise<ActionState> {
  const { locale, t, auth } = await context(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = schema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(t, parsed.error, values);

  const rawId = formData.get("id");
  const id = rawId ? uuidSchema.safeParse(rawId) : null;
  if (id && !id.success) return { error: t("errors.generic"), values };

  const error = await write(auth, parsed.data, id?.data ?? null);
  if (error) return dbFailure(t, error, values, overrides);
  done(locale, section);
}

/** Shared delete flow; foreign-key violations explain what still uses the item. */
async function remove(
  formData: FormData,
  section: Section,
  table: "vehicle_categories" | "locations" | "extras" | "seasonal_rates" | "duration_discounts",
  inUseKey?: MessageKey,
) {
  const { locale, auth } = await context(formData);
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!auth || !id.success) redirect(`/${locale}/admin/${section}?error=forbidden`);
  const { error, count } = await auth.supabase.from(table).delete({ count: "exact" }).eq("id", id.data);
  if (error?.code === "23503" && inUseKey) redirect(`/${locale}/admin/${section}?error=in_use`);
  if (error || count === 0) redirect(`/${locale}/admin/${section}?error=generic`);
  updateTag(CATALOGUE_TAG);
  redirect(`/${locale}/admin/${section}?deleted=1`);
}

// --- Categories --------------------------------------------------------------
export async function saveCategoryAction(_: ActionState, formData: FormData) {
  return save(formData, "categories", categorySchema, async (auth, d, id) => {
    const name = pickI18n(d, "name")!;
    const row = { name, sort_order: d.sort_order };
    const { error } = id
      ? await auth.supabase.from("vehicle_categories").update(row).eq("id", id)
      : await auth.supabase.from("vehicle_categories").insert({ ...row, slug: slugify(name.fr) || "categorie" });
    return error;
  });
}
export async function deleteCategoryAction(formData: FormData) {
  await remove(formData, "categories", "vehicle_categories", "fleet.categories.inUse");
}

// --- Locations ---------------------------------------------------------------
export async function saveLocationAction(_: ActionState, formData: FormData) {
  return save(formData, "locations", locationSchema, async (auth, d, id) => {
    const row = {
      name: pickI18n(d, "name")!,
      address: pickI18n(d, "address"),
      type: d.type,
      city: d.city,
      pickup_fee_mad: d.pickup_fee_mad,
      return_fee_mad: d.return_fee_mad,
      is_active: d.is_active,
      sort_order: d.sort_order,
    };
    const { error } = id
      ? await auth.supabase.from("locations").update(row).eq("id", id)
      : await auth.supabase.from("locations").insert(row);
    return error;
  });
}
export async function deleteLocationAction(formData: FormData) {
  await remove(formData, "locations", "locations", "fleet.locations.inUse");
}

// --- Extras ------------------------------------------------------------------
export async function saveExtraAction(_: ActionState, formData: FormData) {
  return save(formData, "extras", extraSchema, async (auth, d, id) => {
    const name = pickI18n(d, "name")!;
    const row = {
      name,
      description: pickI18n(d, "description"),
      price_mad: d.price_mad,
      pricing: d.pricing,
      max_quantity: d.max_quantity,
      is_active: d.is_active,
      sort_order: d.sort_order,
    };
    const { error } = id
      ? await auth.supabase.from("extras").update(row).eq("id", id)
      : await auth.supabase.from("extras").insert({ ...row, code: slugify(name.fr, "_") || "option" });
    return error;
  });
}
export async function deleteExtraAction(formData: FormData) {
  await remove(formData, "extras", "extras", "fleet.extras.inUse");
}

// --- Seasons & discounts -----------------------------------------------------
export async function saveSeasonAction(_: ActionState, formData: FormData) {
  return save(
    formData,
    "pricing",
    seasonSchema,
    async (auth, d, id) => {
      const row = {
        name: d.name,
        category_id: d.target === "category" ? d.category_id! : null,
        vehicle_id: d.target === "vehicle" ? d.vehicle_id! : null,
        period: toDateRange(d.starts_on, d.ends_on),
        adjustment_percent: d.mode === "percent" ? Number(d.adjustment_percent) : null,
        daily_rate_mad: d.mode === "fixed" ? Number(d.daily_rate_mad) : null,
        min_days: d.min_days,
      };
      const { error } = id
        ? await auth.supabase.from("seasonal_rates").update(row).eq("id", id)
        : await auth.supabase.from("seasonal_rates").insert(row);
      return error;
    },
    { "23P01": "fleet.pricing.seasonOverlap" },
  );
}
export async function deleteSeasonAction(formData: FormData) {
  await remove(formData, "pricing", "seasonal_rates");
}

export async function saveDiscountAction(_: ActionState, formData: FormData) {
  return save(
    formData,
    "pricing",
    discountSchema,
    async (auth, d) => {
      const { error } = await auth.supabase.from("duration_discounts").insert({ min_days: d.min_days, percent: d.percent });
      return error;
    },
    { "23505": "fleet.pricing.discountExists" },
  );
}
export async function deleteDiscountAction(formData: FormData) {
  await remove(formData, "pricing", "duration_discounts");
}
