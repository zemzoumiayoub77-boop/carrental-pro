"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { safeAdminPath } from "@/lib/auth/redirect";
import { clientIp } from "@/lib/rate-limit.server";
import { turnstileToken, verifyTurnstile } from "@/lib/turnstile.server";
import { getTranslator } from "@/i18n/messages";
import type { MessageKey } from "@/i18n/translator";
import {
  emailSchema,
  factorIdSchema,
  parseLocale,
  passwordSchema,
  signInSchema,
  totpCodeSchema,
} from "./schemas";

/**
 * Server Actions are public HTTP endpoints: every action validates its input
 * with Zod and relies on the Supabase session (never on client-sent ids).
 * Messages are translated here so the client receives plain text.
 */

export type FormState = { error?: string; success?: string; email?: string };

async function message(formData: FormData, key: MessageKey) {
  const t = await getTranslator(parseLocale(formData.get("locale")));
  return t(key);
}

export async function signInAction(_: FormState, formData: FormData): Promise<FormState> {
  const locale = parseLocale(formData.get("locale"));
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isSupabaseConfigured()) return { error: await message(formData, "errors.notConfigured"), email };

  const parsed = signInSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: await message(formData, "auth.invalidCredentials"), email };

  const captcha = await verifyTurnstile(turnstileToken(formData), await clientIp(), "login");
  if (!captcha.ok) return { error: await message(formData, `captcha.${captcha.reason}`), email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    const key: MessageKey = error?.status === 429 ? "errors.tooManyAttempts" : "auth.invalidCredentials";
    return { error: await message(formData, key), email };
  }

  // A valid Supabase user is not necessarily staff.
  const { data: profile } = await supabase
    .from("staff_profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { error: await message(formData, "auth.notStaff"), email };
  }

  const next = safeAdminPath(formData.get("next"), locale);
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    redirect(`/${locale}/admin/mfa?next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function signOutAction(formData: FormData) {
  const locale = parseLocale(formData.get("locale"));
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect(`/${locale}/admin/login`);
}

export async function requestPasswordResetAction(_: FormState, formData: FormData): Promise<FormState> {
  const locale = parseLocale(formData.get("locale"));
  if (!isSupabaseConfigured()) return { error: await message(formData, "errors.notConfigured") };

  const parsed = emailSchema.safeParse({ email: String(formData.get("email") ?? "").trim().toLowerCase() });
  if (!parsed.success) return { error: await message(formData, "auth.invalidEmail") };

  const captcha = await verifyTurnstile(turnstileToken(formData), await clientIp(), "password_reset");
  if (!captcha.ok) return { error: await message(formData, `captcha.${captcha.reason}`) };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/${locale}/admin/reset-password`,
  });
  if (error?.status === 429) return { error: await message(formData, "errors.tooManyAttempts") };

  // Same answer whether or not the account exists (no account enumeration).
  return { success: await message(formData, "auth.linkSent") };
}

export async function updatePasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const locale = parseLocale(formData.get("locale"));
  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    const mismatch = parsed.error.issues.some((i) => i.path[0] === "confirm");
    return { error: await message(formData, mismatch ? "auth.passwordMismatch" : "auth.passwordRules") };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect(`/${locale}/admin/login?error=link_expired`);

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const key: MessageKey =
      error.code === "weak_password" ? "auth.passwordWeak" : error.status === 429 ? "errors.tooManyAttempts" : "errors.generic";
    return { error: await message(formData, key) };
  }
  redirect(`/${locale}/admin`);
}

/** Second step of sign-in: verify a TOTP code for the enrolled factor. */
export async function verifyMfaAction(_: FormState, formData: FormData): Promise<FormState> {
  const locale = parseLocale(formData.get("locale"));
  const parsed = totpCodeSchema.safeParse({ code: String(formData.get("code") ?? "").replace(/\s/g, "") });
  if (!parsed.success) return { error: await message(formData, "auth.invalidCode") };

  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) redirect(`/${locale}/admin/login`);

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data.code });
  if (error) return { error: await message(formData, "auth.invalidCode") };
  redirect(safeAdminPath(formData.get("next"), locale));
}

export type EnrollmentState = FormState & { factorId?: string; qrCode?: string; secret?: string };

/** Start TOTP enrolment: returns the QR code (SVG data URL) and secret. */
export async function startMfaEnrollmentAction(_: EnrollmentState, formData: FormData): Promise<EnrollmentState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { error: await message(formData, "errors.forbidden") };

  // Clean up abandoned, unverified enrolments first.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `CarRental Pro ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error || !data) return { error: await message(formData, "errors.generic") };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmMfaEnrollmentAction(prev: EnrollmentState, formData: FormData): Promise<EnrollmentState> {
  const locale = parseLocale(formData.get("locale"));
  const factorId = factorIdSchema.safeParse(formData.get("factorId"));
  const code = totpCodeSchema.safeParse({ code: String(formData.get("code") ?? "").replace(/\s/g, "") });
  if (!factorId.success || !code.success) return { ...prev, error: await message(formData, "auth.invalidCode") };

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factorId.data, code: code.data.code });
  if (error) return { ...prev, error: await message(formData, "auth.invalidCode") };
  redirect(`/${locale}/admin/account?mfa=enabled`);
}
