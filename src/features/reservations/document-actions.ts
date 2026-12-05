"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { CUSTOMER_DOCUMENTS_BUCKET } from "./documents";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const slotSchema = z.object({
  customerId: z.uuid(),
  type: z.enum(["national_id", "driver_license", "passport", "other"]),
  side: z.enum(["front", "back"]),
});

type Result = { ok: boolean; error?: string };

/**
 * Records an ID / licence photo the browser uploaded (compressed, private bucket)
 * to customers/<customer-id>/<uuid>.webp. Replaces the previous photo of that slot.
 */
export async function addCustomerDocumentAction(
  locale: string,
  input: { customerId: string; type: string; side: string },
  path: string,
): Promise<Result> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  const parsed = slotSchema.safeParse(input);
  if (!parsed.success || !new RegExp(`^customers/${parsed.data.customerId}/${UUID}\\.webp$`).test(path)) {
    return { ok: false, error: t("errors.generic") };
  }
  const { customerId, type, side } = parsed.data;
  const { data: previous } = await auth.supabase
    .from("customer_documents")
    .select("id, storage_path")
    .eq("customer_id", customerId)
    .eq("type", type)
    .eq("side", side);

  const { error } = await auth.supabase
    .from("customer_documents")
    .insert({ customer_id: customerId, type, side, storage_path: path, uploaded_by: auth.staffId });
  if (error) {
    await auth.supabase.storage.from(CUSTOMER_DOCUMENTS_BUCKET).remove([path]);
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[documents] add failed", error.code, error.message);
    return { ok: false, error: t(e.key, e.values) };
  }
  // Only one photo per slot: the old one is removed (row + file).
  for (const old of previous ?? []) {
    const { error: delError } = await auth.supabase.from("customer_documents").delete().eq("id", old.id);
    if (!delError) await auth.supabase.storage.from(CUSTOMER_DOCUMENTS_BUCKET).remove([old.storage_path]);
  }
  revalidatePath(`/${parseLocale(locale)}/admin/customers/${customerId}`);
  return { ok: true };
}

export async function deleteCustomerDocumentAction(locale: string, documentId: string): Promise<Result> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  if (!z.uuid().safeParse(documentId).success) return { ok: false, error: t("errors.generic") };
  const { data: doc } = await auth.supabase
    .from("customer_documents")
    .select("customer_id, storage_path")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc) return { ok: false, error: t("errors.generic") };
  const { error } = await auth.supabase.from("customer_documents").delete().eq("id", documentId);
  if (error) return { ok: false, error: t(toUserFacingError(error).key) };
  await auth.supabase.storage.from(CUSTOMER_DOCUMENTS_BUCKET).remove([doc.storage_path]);
  revalidatePath(`/${parseLocale(locale)}/admin/customers/${doc.customer_id}`);
  return { ok: true };
}
