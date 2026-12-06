"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, formDataToObject, optionalText, type ActionState } from "@/lib/form";
import { normalizePhone } from "@/lib/phone";
import { SITE_URL } from "@/lib/site-url";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { CONTRACT_FILES_BUCKET } from "./queries";
import { DAMAGE_ZONES, MAX_CONTRACT_PHOTOS } from "./zones";

const uuid = z.uuid();
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

function logIfUnexpected(where: string, error: { code?: string; message?: string }) {
  const e = toUserFacingError(error);
  if (e.key === "errors.generic") console.error(`[contracts] ${where}`, error.code, error.message);
  return e;
}

/** Creates (or opens) the contract of a confirmed reservation, then opens it. */
export async function createContractAction(formData: FormData) {
  const locale = parseLocale(formData.get("locale"));
  const reservationId = String(formData.get("reservation_id") ?? "");
  const auth = await authorizeAction(ROLES.staff);
  if (!auth || !uuid.safeParse(reservationId).success) redirect(`/${locale}/admin/reservations/${reservationId}?error=contract`);
  const { data, error } = await auth.supabase.rpc("create_contract", { p_reservation_id: reservationId });
  if (error || !data) {
    logIfUnexpected("create", error ?? {});
    redirect(`/${locale}/admin/reservations/${reservationId}?error=contract`);
  }
  redirect(`/${locale}/admin/contracts/${data}`);
}

const optionalInt = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.coerce.number().int().min(0).max(max).optional());
const optionalDay = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
);

const contractSchema = z.object({
  contract_id: z.uuid(),
  driver_full_name: optionalText(120),
  driver_id_number: optionalText(40),
  driver_license_number: optionalText(40),
  driver_license_issued_on: optionalDay,
  driver_phone: optionalText(30),
  driver_address: optionalText(200),
  mileage_out: optionalInt(2_000_000),
  fuel_out: optionalInt(8),
  mileage_in: optionalInt(2_000_000),
  fuel_in: optionalInt(8),
  notes: optionalText(2000),
  damages: z.string().max(8000).default("[]"),
});

const damagesSchema = z
  .array(z.object({ zone: z.enum(DAMAGE_ZONES), note: z.string().trim().max(200).optional() }))
  .max(40);

/** Departure / return state, second driver and damages (locked once signed, except the return). */
export async function saveContractAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { error: t("errors.forbidden"), values };

  const parsed = contractSchema.safeParse(formDataToObject(formData));
  let damages: z.infer<typeof damagesSchema> = [];
  try {
    damages = damagesSchema.parse(JSON.parse(parsed.success ? parsed.data.damages : "[]"));
  } catch {
    return { error: t("form.fixErrors"), values };
  }
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) fieldErrors[key] = t("form.invalid");
    }
    return { error: t("form.fixErrors"), fieldErrors, values };
  }
  const d = parsed.data;
  let phone: string | undefined;
  if (d.driver_phone) {
    phone = normalizePhone(d.driver_phone) ?? undefined;
    if (!phone) return { error: t("form.fixErrors"), fieldErrors: { driver_phone: t("form.invalid") }, values };
  }
  if (d.mileage_out != null && d.mileage_in != null && d.mileage_in < d.mileage_out) {
    return { error: t("form.fixErrors"), fieldErrors: { mileage_in: t("contracts.mileageInBelowOut") }, values };
  }

  const { data: current } = await auth.supabase.from("contracts").select("signed_at").eq("id", d.contract_id).maybeSingle();
  if (!current) return { error: t("errors.contract_not_found"), values };
  const second_driver = Object.fromEntries(
    Object.entries({
      full_name: d.driver_full_name,
      id_number: d.driver_id_number,
      license_number: d.driver_license_number,
      license_issued_on: d.driver_license_issued_on,
      phone,
      address: d.driver_address,
    }).filter(([, v]) => v),
  );
  const returnFields = { mileage_in: d.mileage_in ?? null, fuel_in: d.fuel_in ?? null, notes: d.notes ?? null };
  const update = current.signed_at
    ? returnFields
    : {
        ...returnFields,
        second_driver,
        mileage_out: d.mileage_out ?? null,
        fuel_out: d.fuel_out ?? null,
        damages: damages.map((x) => (x.note ? { zone: x.zone, note: x.note } : { zone: x.zone })),
      };
  const { error } = await auth.supabase.from("contracts").update(update).eq("id", d.contract_id);
  if (error) {
    const e = logIfUnexpected("save", error);
    return { error: t(e.key, e.values), values };
  }
  revalidatePath(`/${locale}/admin/contracts/${d.contract_id}`);
  return { success: t("contracts.saved") };
}

type Result = { ok: boolean; error?: string };

/** Records a departure photo the browser uploaded to contracts/<id>/photo-<uuid>.webp. */
export async function addContractPhotoAction(locale: string, contractId: string, path: string): Promise<Result> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  if (!uuid.safeParse(contractId).success || !new RegExp(`^contracts/${contractId}/photo-${UUID}\\.webp$`).test(path)) {
    return { ok: false, error: t("errors.generic") };
  }
  const { data: c } = await auth.supabase.from("contracts").select("photos, signed_at").eq("id", contractId).maybeSingle();
  if (!c) return { ok: false, error: t("errors.contract_not_found") };
  if (c.signed_at) return { ok: false, error: t("errors.contract_signed") };
  if (c.photos.length >= MAX_CONTRACT_PHOTOS) return { ok: false, error: t("contracts.photos.max", { count: MAX_CONTRACT_PHOTOS }) };
  const { error } = await auth.supabase.from("contracts").update({ photos: [...c.photos, path] }).eq("id", contractId);
  if (error) {
    const e = logIfUnexpected("photo", error);
    return { ok: false, error: t(e.key, e.values) };
  }
  revalidatePath(`/${locale}/admin/contracts/${contractId}`);
  return { ok: true };
}

export async function removeContractPhotoAction(locale: string, contractId: string, path: string): Promise<Result> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  if (!uuid.safeParse(contractId).success) return { ok: false, error: t("errors.generic") };
  const { data: c } = await auth.supabase.from("contracts").select("photos, signed_at").eq("id", contractId).maybeSingle();
  if (!c || !c.photos.includes(path)) return { ok: false, error: t("errors.contract_not_found") };
  if (c.signed_at) return { ok: false, error: t("errors.contract_signed") };
  const { error } = await auth.supabase.from("contracts").update({ photos: c.photos.filter((p) => p !== path) }).eq("id", contractId);
  if (error) {
    const e = logIfUnexpected("photo-remove", error);
    return { ok: false, error: t(e.key, e.values) };
  }
  await auth.supabase.storage.from(CONTRACT_FILES_BUCKET).remove([path]);
  revalidatePath(`/${locale}/admin/contracts/${contractId}`);
  return { ok: true };
}

/** The customer signed on the screen: the browser uploaded the PNG, we lock the contract. */
export async function signContractAction(locale: string, contractId: string, path: string, signerName: string): Promise<Result> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  const name = signerName.trim();
  if (
    !uuid.safeParse(contractId).success ||
    !new RegExp(`^contracts/${contractId}/signature-${UUID}\\.png$`).test(path) ||
    name.length < 2 ||
    name.length > 120
  ) {
    return { ok: false, error: t("form.fixErrors") };
  }
  const { error } = await auth.supabase
    .from("contracts")
    .update({ signature_path: path, signer_name: name, signed_at: new Date().toISOString() })
    .eq("id", contractId);
  if (error) {
    await auth.supabase.storage.from(CONTRACT_FILES_BUCKET).remove([path]);
    const e = logIfUnexpected("sign", error);
    return { ok: false, error: t(e.key, e.values) };
  }
  revalidatePath(`/${locale}/admin/contracts/${contractId}`);
  return { ok: true };
}

/** Secure 7-day link to the contract, to send to the customer on WhatsApp. */
export async function shareContractAction(locale: string, contractId: string): Promise<Result & { url?: string }> {
  const t = await getTranslator(parseLocale(locale));
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false, error: t("errors.forbidden") };
  if (!uuid.safeParse(contractId).success) return { ok: false, error: t("errors.generic") };
  const { data: token, error } = await auth.supabase.rpc("create_contract_share", { p_contract_id: contractId });
  if (error || !token) {
    const e = logIfUnexpected("share", error ?? {});
    return { ok: false, error: t(e.key, e.values) };
  }
  // The page opens in the customer's language (the WhatsApp message is in it too).
  const { data: c } = await auth.supabase.from("contracts").select("reservations(locale)").eq("id", contractId).maybeSingle();
  const customerLocale = (c?.reservations as { locale?: string } | null)?.locale;
  return { ok: true, url: `${SITE_URL}/${parseLocale(customerLocale ?? locale)}/contract/${token}` };
}
