"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, type ActionState } from "@/lib/form";
import { getTranslator } from "@/i18n/messages";
import type { Translator } from "@/i18n/translator";
import { parseLocale } from "@/features/auth/schemas";
import { activeSchema, inviteSchema, memberSchema, roleSchema } from "./schemas";
import { sendInvitation } from "@/features/notifications/send.server";
import { createInvitation, renewInvitation, revokeInvitation, setSignInBlocked, type TeamError } from "./team.server";

/**
 * Team management — owner only (with completed 2FA, see authorizeAction).
 * Invitation results carry the one-time link back to the page; it is never
 * stored or logged.
 */

export type InviteState = ActionState & {
  link?: string;
  name?: string;
  /** Outcome of the invitation e-mail; the link is shown in every case. */
  emailStatus?: "sent" | "failed" | "skipped";
  email?: string;
};

const teamError = (t: Translator, e: TeamError) =>
  e === "notFound" ? t("errors.staff_not_found") : t(`team.errors.${e}`);

async function ownerContext(formData: FormData) {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(ROLES.owner);
  return { locale, t, auth };
}

export async function inviteAction(_: InviteState, formData: FormData): Promise<InviteState> {
  const { locale, t, auth } = await ownerContext(formData);
  const values = echoValues(formData);
  if (!auth) return { error: t("errors.forbidden"), values };
  const parsed = inviteSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      error: t("form.fixErrors"),
      fieldErrors: fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") }),
      values,
    };
  }
  const result = await createInvitation({
    email: parsed.data.email,
    fullName: parsed.data.full_name,
    role: parsed.data.role,
    locale,
  });
  if (!result.ok) return { error: teamError(t, result.error), values };
  const mail = await sendInvitation({
    to: parsed.data.email,
    name: parsed.data.full_name,
    roleLabel: t(`roles.${parsed.data.role}`),
    link: result.link,
    locale,
    staffId: result.userId,
  });
  refresh(); // show the new member in the list; the link stays in this form's state only
  return {
    success: t("team.done.invited"),
    link: result.link,
    name: parsed.data.full_name,
    emailStatus: mail.status,
    email: parsed.data.email,
  };
}

export async function renewInviteAction(_: InviteState, formData: FormData): Promise<InviteState> {
  const { locale, t, auth } = await ownerContext(formData);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = memberSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };
  const result = await renewInvitation(parsed.data.id, locale);
  if (!result.ok) return { error: teamError(t, result.error) };
  const mail = await sendInvitation({
    to: result.email,
    name: result.name,
    roleLabel: t(`roles.${result.role}`),
    link: result.link,
    locale,
    staffId: parsed.data.id,
  });
  return { success: t("team.done.resent"), link: result.link, name: result.name, emailStatus: mail.status, email: result.email };
}

export async function revokeInviteAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await ownerContext(formData);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = memberSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };
  if (parsed.data.id === auth.staffId) return { error: t("errors.cannot_change_self") };
  const result = await revokeInvitation(parsed.data.id);
  if (!result.ok) return { error: teamError(t, result.error) };
  redirect(`/${locale}/admin/team?done=revoked`);
}

export async function setRoleAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await ownerContext(formData);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = roleSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };

  const { data: current } = await auth.supabase.from("staff_profiles").select("is_active").eq("id", parsed.data.id).maybeSingle();
  if (!current) return { error: t("errors.staff_not_found") };
  const { error } = await auth.supabase.rpc("admin_update_staff", {
    p_staff_id: parsed.data.id,
    p_role: parsed.data.role,
    p_is_active: current.is_active,
  });
  if (error) return { error: t(toUserFacingError(error).key) };
  redirect(`/${locale}/admin/team?done=roleSaved`);
}

export async function setActiveAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { locale, t, auth } = await ownerContext(formData);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = activeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };

  // Database first: owner-only, last-owner and not-yourself rules + audit log.
  const { error } = await auth.supabase.rpc("admin_update_staff", {
    p_staff_id: parsed.data.id,
    p_role: parsed.data.role,
    p_is_active: parsed.data.active,
  });
  if (error) return { error: t(toUserFacingError(error).key) };
  await setSignInBlocked(parsed.data.id, !parsed.data.active);
  redirect(`/${locale}/admin/team?done=${parsed.data.active ? "reactivated" : "deactivated"}`);
}
