"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { updateTag } from "next/cache";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { companyInstant } from "@/lib/datetime";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, type ActionState } from "@/lib/form";
import { getTranslator } from "@/i18n/messages";
import type { Translator } from "@/i18n/translator";
import { parseLocale } from "@/features/auth/schemas";
import { AVAILABILITY_TAG } from "@/features/public/queries";
import { notifyStatusChange } from "@/features/notifications/send.server";
import {
  blacklistSchema,
  customerSchema,
  maintenanceSchema,
  notesSchema,
  rescheduleSchema,
  staffBookingSchema,
  transitionSchema,
} from "./schemas";

/**
 * Staff actions on reservations, customers and maintenance. Each one:
 * authorizes the caller (role + 2FA), validates input with Zod, then lets the
 * database enforce the business rules (state machine, exclusion constraint).
 */

async function context(formData: FormData, roles: readonly ("owner" | "manager" | "agent")[] = ROLES.staff) {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(roles);
  return { locale, t, auth };
}

const fail = (t: Translator, error: Parameters<typeof toUserFacingError>[0], overrides?: Parameters<typeof toUserFacingError>[1]) => {
  const e = toUserFacingError(error, overrides);
  if (e.key === "errors.generic") console.error("[reservations] action failed", error?.code, error?.message);
  return t(e.key, e.values);
};

// --- Workflow ----------------------------------------------------------------

export async function transitionAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await context(formData);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = transitionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };

  const { id, to, note } = parsed.data;
  const { data: updated, error } = await auth.supabase.rpc("transition_reservation", {
    p_reservation_id: id,
    p_to_status: to,
    p_note: note ?? undefined,
  });
  if (error) return { error: fail(t, error) };
  updateTag(AVAILABILITY_TAG);
  if ((to === "confirmed" || to === "rejected" || to === "cancelled") && updated?.reference) {
    const reference = updated.reference;
    after(() => notifyStatusChange(reference, to));
  }
  redirect(`/${locale}/admin/reservations/${id}?done=${to}`);
}

export async function rescheduleAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await context(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };
  const parsed = rescheduleSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.invalid_period"), values };
  const d = parsed.data;
  const start = companyInstant(d.from, d.from_time);
  const end = companyInstant(d.to, d.to_time);
  if (!start || !end || end <= start) return { error: t("errors.invalid_period"), values };

  const { error } = await auth.supabase.rpc("reschedule_reservation", { p_reservation_id: d.id, p_start_at: start, p_end_at: end });
  if (error) return { error: fail(t, error), values };
  updateTag(AVAILABILITY_TAG);
  redirect(`/${locale}/admin/reservations/${d.id}?done=rescheduled`);
}

export async function saveNotesAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { t, auth } = await context(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };
  const parsed = notesSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return { error: t("form.fixErrors"), fieldErrors: fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") }), values };
  }
  const { error } = await auth.supabase
    .from("reservations")
    .update({ internal_notes: parsed.data.internal_notes ?? null, flight_number: parsed.data.flight_number ?? null })
    .eq("id", parsed.data.id);
  if (error) return { error: fail(t, error), values };
  return { success: t("form.saved") };
}

export async function createStaffBookingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await context(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };
  const parsed = staffBookingSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      error: t("form.fixErrors"),
      fieldErrors: fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") }),
      values,
    };
  }
  const d = parsed.data;
  const start = companyInstant(d.from, d.from_time);
  const end = companyInstant(d.to, d.to_time);
  if (!start || !end || end <= start) return { error: t("errors.invalid_period"), values };

  const { data, error } = await auth.supabase.rpc("create_admin_reservation", {
    p: {
      vehicle_id: d.vehicle_id,
      start_at: start,
      end_at: end,
      pickup_location_id: d.pickup_location_id,
      return_location_id: d.return_location_id,
      source: d.source,
      internal_notes: d.internal_notes ?? null,
      confirm: d.status === "confirmed",
      daily_rate_mad: d.daily_rate_mad ?? null,
      discount_mad: d.discount_mad ?? null,
      locale,
      ...(d.customer_mode === "existing"
        ? { customer_id: d.customer_id }
        : { customer: { full_name: d.full_name, phone: d.phone, email: d.email ?? null } }),
    },
  });
  if (error || !data) return { error: fail(t, error), values };
  updateTag(AVAILABILITY_TAG);
  const created = data as { id: string; reference: string; status: string };
  if (created.status === "confirmed") after(() => notifyStatusChange(created.reference, "confirmed"));
  redirect(`/${locale}/admin/reservations/${created.id}?done=created`);
}

// --- Customers ---------------------------------------------------------------

export async function saveCustomerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { t, auth } = await context(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };
  const parsed = customerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      error: t("form.fixErrors"),
      fieldErrors: fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") }),
      values,
    };
  }
  const d = parsed.data;
  // Explicit allow-list: blacklist fields are handled separately (managers only).
  const row = {
    full_name: d.full_name,
    phone: d.phone,
    email: d.email ?? null,
    whatsapp: d.whatsapp ?? null,
    date_of_birth: d.date_of_birth ?? null,
    nationality: d.nationality ?? null,
    id_document_type: d.id_document_type ?? null,
    id_document_number: d.id_document_number ?? null,
    driver_license_number: d.driver_license_number ?? null,
    license_issued_on: d.license_issued_on ?? null,
    address: d.address ?? null,
    city: d.city ?? null,
    notes: d.notes ?? null,
  };
  const { error } = await auth.supabase.from("customers").update(row).eq("id", d.id);
  if (error) return { error: fail(t, error, { "23505": "customers.phoneTaken" }), values };
  return { success: t("form.saved") };
}

/** Blacklisting is a manager decision. */
export async function setBlacklistAction(formData: FormData) {
  const { locale, auth } = await context(formData, ROLES.managers);
  const parsed = blacklistSchema.safeParse(formDataToObject(formData));
  if (!auth || !parsed.success) redirect(`/${locale}/admin/customers?error=forbidden`);
  const blacklisted = parsed.data.blacklisted === "1";
  await auth.supabase
    .from("customers")
    .update({ is_blacklisted: blacklisted, blacklist_reason: blacklisted ? (parsed.data.reason ?? null) : null })
    .eq("id", parsed.data.id);
  redirect(`/${locale}/admin/customers/${parsed.data.id}?done=${blacklisted ? "blacklisted" : "unblacklisted"}`);
}

// --- Maintenance -------------------------------------------------------------

export async function saveMaintenanceAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await context(formData, ROLES.managers);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };
  const parsed = maintenanceSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const fieldErrors = fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") });
    if (parsed.error.issues.some((i) => i.message === "end_before_start")) fieldErrors.to = t("fleet.pricing.endBeforeStart");
    return { error: t("form.fixErrors"), fieldErrors, values };
  }
  const d = parsed.data;
  const start = companyInstant(d.from, d.from_time);
  const end = companyInstant(d.to, d.to_time);
  if (!start || !end || end <= start) return { error: t("errors.invalid_period"), values };

  const row = {
    vehicle_id: d.vehicle_id,
    period: `[${start},${end})`,
    kind: d.kind,
    reason: d.reason,
    note: d.note ?? null,
  };
  const { error } = d.id
    ? await auth.supabase.from("availability_blocks").update(row).eq("id", d.id)
    : await auth.supabase.from("availability_blocks").insert({ ...row, created_by: auth.staffId });
  if (error) return { error: fail(t, error, { "23P01": "maintenance.overlap" }), values };
  updateTag(AVAILABILITY_TAG);
  redirect(`/${locale}/admin/maintenance?saved=1`);
}

export async function deleteMaintenanceAction(formData: FormData) {
  const { locale, auth } = await context(formData, ROLES.managers);
  const id = String(formData.get("id") ?? "");
  if (!auth || !/^[0-9a-f-]{36}$/i.test(id)) redirect(`/${locale}/admin/maintenance?error=forbidden`);
  const { error, count } = await auth.supabase
    .from("availability_blocks")
    .delete({ count: "exact" })
    .eq("id", id)
    .neq("kind", "reservation");
  if (error || !count) redirect(`/${locale}/admin/maintenance?error=generic`);
  updateTag(AVAILABILITY_TAG);
  redirect(`/${locale}/admin/maintenance?deleted=1`);
}
