"use server";

import { updateTag } from "next/cache";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, formDataToObject, pickI18n, type ActionState } from "@/lib/form";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { AVAILABILITY_TAG, SETTINGS_TAG } from "@/features/public/queries";
import { CATALOGUE_TAG } from "@/features/fleet/constants";
import { hoursFromInput, settingsSchema, SOCIAL_NETWORKS, type SocialNetwork } from "./schemas";

const NETWORK_NAMES: Record<SocialNetwork, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };

/** Owner only (RLS: "owner updates company settings"). */
export async function saveSettingsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  const auth = await authorizeAction(ROLES.owner);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = settingsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (!key || fieldErrors[key]) continue;
      if (key in SOCIAL_NETWORKS) fieldErrors[key] = t("settings.invalidUrl", { network: NETWORK_NAMES[key as SocialNetwork] });
      else if (issue.message === "maxBelowMin") fieldErrors[key] = t("settings.maxBelowMin");
      else if (issue.code === "invalid_type" && issue.input === undefined) fieldErrors[key] = t("form.required");
      else if (issue.code === "too_small" && issue.origin === "string") fieldErrors[key] = t("form.required");
      else fieldErrors[key] = t("form.invalid");
    }
    return { error: t("form.fixErrors"), fieldErrors, values };
  }
  const d = parsed.data;
  const social: Record<string, string> = {};
  for (const n of Object.keys(SOCIAL_NETWORKS) as SocialNetwork[]) if (d[n]) social[n] = d[n];

  const { error } = await auth.supabase
    .from("company_settings")
    .update({
      company_name: d.company_name,
      phone: d.phone,
      whatsapp_number: d.whatsapp_number,
      email: d.email,
      city: d.city,
      address: pickI18n(d as Record<string, unknown>, "address")!,
      social_links: social,
      opening_hours: hoursFromInput(d as Record<string, unknown>),
      min_rental_days: d.min_rental_days,
      max_rental_days: d.max_rental_days,
      min_notice_hours: d.min_notice_hours,
      buffer_minutes: d.buffer_minutes,
      max_pending_per_customer: d.max_pending_per_customer,
      default_deposit_mad: d.default_deposit_mad,
    })
    .eq("id", true)
    .select("id")
    .single();
  if (error) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[settings] save failed", error.code, error.message);
    return { error: t(e.key, e.values), values };
  }
  // Public pages (footer, contact, booking rules) and availability use these values.
  updateTag(SETTINGS_TAG);
  updateTag(AVAILABILITY_TAG);
  updateTag(CATALOGUE_TAG);
  return { success: t("settings.saved") };
}
