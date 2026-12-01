"use server";

import { redirect } from "next/navigation";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { containsCardNumber } from "@/lib/card-number";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, type ActionState } from "@/lib/form";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { expenseSchema, voidExpenseSchema } from "./schemas";

/**
 * Expenses: managers and the owner only. The database (record_expense /
 * void_expense) enforces the rules again; these actions authorize the
 * caller, validate the form and translate errors.
 */

export async function recordExpenseAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = expenseSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      error: t("form.fixErrors"),
      fieldErrors: fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") }),
      values,
    };
  }
  const d = parsed.data;
  if (containsCardNumber(d.description) || containsCardNumber(d.supplier)) {
    const { description, supplier, ...safe } = values;
    void description;
    void supplier;
    return { error: t("errors.cardData"), values: safe };
  }

  const { error } = await auth.supabase.rpc("record_expense", {
    p: {
      spent_on: d.spent_on,
      category: d.category,
      amount_mad: d.amount_mad,
      method: d.method,
      vehicle_id: d.vehicle_id ?? null,
      supplier: d.supplier ?? null,
      description: d.description,
    },
  });
  if (error) {
    if (error.code === "23514") return { error: t("errors.cardData"), values };
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[expenses] record failed", error.code, error.message);
    return { error: t(e.key, e.values), values };
  }
  redirect(`/${locale}/admin/expenses?done=recorded`);
}

export async function voidExpenseAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = voidExpenseSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.reason_required"), values };

  const { error } = await auth.supabase.rpc("void_expense", { p_expense_id: parsed.data.id, p_reason: parsed.data.reason });
  if (error) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[expenses] void failed", error.code, error.message);
    return { error: t(e.key, e.values), values };
  }
  redirect(`/${locale}/admin/expenses?done=voided`);
}
