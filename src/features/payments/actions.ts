"use server";

import { redirect } from "next/navigation";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { containsCardNumber } from "@/lib/card-number";
import { companyInstant } from "@/lib/datetime";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, type ActionState } from "@/lib/form";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { paymentSchema, voidPaymentSchema } from "./schemas";

/**
 * Recording and voiding payments. The database (record_payment /
 * void_payment) enforces the money rules; these actions authorize the
 * caller, validate the form and translate errors. No card data is ever
 * accepted: card payments are taken on the agency terminal.
 */

export async function recordPaymentAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = paymentSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      error: t("form.fixErrors"),
      fieldErrors: fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") }),
      values,
    };
  }
  const d = parsed.data;
  const cardFields: Record<string, string> = {};
  if (containsCardNumber(d.reference)) cardFields.reference = t("errors.cardData");
  if (containsCardNumber(d.note)) cardFields.note = t("errors.cardData");
  if (Object.keys(cardFields).length) {
    // Never echo the card number back into the form.
    const { reference, note, ...safe } = values;
    void reference;
    void note;
    return { error: t("errors.cardData"), fieldErrors: cardFields, values: safe };
  }

  const receivedAt = companyInstant(d.date, d.time);
  if (!receivedAt) return { error: t("form.fixErrors"), fieldErrors: { date: t("form.invalid") }, values };

  const { error } = await auth.supabase.rpc("record_payment", {
    p: {
      reservation_id: d.reservation_id,
      kind: d.kind,
      method: d.method,
      amount_mad: d.amount_mad,
      received_at: receivedAt,
      reference: d.reference ?? null,
      note: d.note ?? null,
    },
  });
  if (error) {
    if (error.code === "23514") return { error: t("errors.cardData"), values };
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[payments] record failed", error.code, error.message);
    return { error: t(e.key, e.values), values };
  }
  redirect(`/${locale}/admin/reservations/${d.reservation_id}?done=payment#payments`);
}

export async function voidPaymentAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = voidPaymentSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.reason_required"), values };

  const { error } = await auth.supabase.rpc("void_payment", {
    p_payment_id: parsed.data.id,
    p_reason: parsed.data.reason,
  });
  if (error) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[payments] void failed", error.code, error.message);
    return { error: t(e.key, e.values), values };
  }
  redirect(`/${locale}/admin/reservations/${parsed.data.reservation_id}?done=voided#payments`);
}
