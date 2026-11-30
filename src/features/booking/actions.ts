"use server";

import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import { companyInstant } from "@/lib/datetime";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, type ActionState } from "@/lib/form";
import { clientIp, rateLimit } from "@/lib/rate-limit.server";
import { verifyTurnstile } from "@/lib/turnstile.server";
import { sendEmail } from "@/lib/email.server";
import { getServerEnv } from "@/lib/env.server";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { getCompany } from "@/features/public/queries";
import type { Quote } from "@/types/database";
import { getRequestSummary, lookupRequest, submitRequest, type LookupResult } from "./booking.server";
import { customerEmail, staffEmail } from "./emails";
import { lookupSchema, quoteInputSchema, requestSchema, type QuoteInput } from "./schemas";
import { CONFIRMATION_COOKIE } from "./constants";

export type QuoteResult =
  | { ok: true; quote: Quote; available: boolean }
  | { ok: false; error: string };

/**
 * Live price for the booking form. Runs as the anonymous role: the database
 * computes the price (seasons, discounts, extras, fees) — never the browser.
 */
export async function quoteAction(locale: string, input: QuoteInput): Promise<QuoteResult> {
  const t = await getTranslator(parseLocale(locale));
  const parsed = quoteInputSchema.safeParse(input);
  if (!parsed.success || !isSupabaseConfigured()) return { ok: false, error: t("errors.invalid_period") };
  const q = parsed.data;
  const start = companyInstant(q.from, q.fromTime);
  const end = companyInstant(q.to, q.toTime);
  if (!start || !end || end <= start) return { ok: false, error: t("errors.invalid_period") };

  const company = await getCompany();
  if (new Date(start).getTime() < Date.now() + company.minNoticeHours * 3_600_000) {
    return { ok: false, error: t("errors.too_short_notice", { value: company.minNoticeHours }) };
  }

  const supabase = createPublicClient();
  const [quote, availability] = await Promise.all([
    supabase.rpc("quote_reservation", {
      p_vehicle_id: q.vehicleId,
      p_start_at: start,
      p_end_at: end,
      p_pickup_location_id: q.pickupId,
      p_return_location_id: q.returnId,
      p_extras: q.extras,
    }),
    supabase.rpc("is_vehicle_available", { p_vehicle_id: q.vehicleId, p_start_at: start, p_end_at: end }),
  ]);
  if (quote.error) {
    const e = toUserFacingError(quote.error);
    return { ok: false, error: t(e.key, e.values) };
  }
  return { ok: true, quote: quote.data as unknown as Quote, available: availability.data === true };
}

/** Public reservation request: validate → anti-bot → rate limit → database. */
export async function submitReservationAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  delete values["cf-turnstile-response"];

  // Honeypot: real users never see or fill this field.
  if (formData.get("website")) return { error: t("errors.generic"), values };

  const parsed = requestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const fieldErrors = fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") });
    if (fieldErrors.consent) fieldErrors.consent = t("errors.consent_required");
    // An empty required field says "required", not "invalid".
    for (const key of ["full_name", "phone", "date_of_birth"]) {
      if (fieldErrors[key] && !String(formData.get(key) ?? "").trim()) fieldErrors[key] = t("form.required");
    }
    return { error: t("form.fixErrors"), fieldErrors, values };
  }
  const input = parsed.data;
  const start = companyInstant(input.from, input.from_time);
  const end = companyInstant(input.to, input.to_time);
  if (!start || !end || end <= start) return { error: t("errors.invalid_period"), values };

  const ip = await clientIp();
  if (!(await verifyTurnstile(String(formData.get("cf-turnstile-response") ?? "") || null, ip))) {
    return { error: t("booking.errors.captcha"), values };
  }
  const allowed =
    (await rateLimit("reserve:ip", ip, 5, 600)) && (await rateLimit("reserve:phone", input.phone, 3, 3600));
  if (!allowed) return { error: t("errors.tooManyAttempts"), values };

  const { data, error } = await submitRequest(input, start, end, locale);
  if (error || !data) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[booking] submit failed", error?.code, error?.message);
    return { error: t(e.key, e.values), values };
  }

  // The confirmation page shows details only to the browser that sent the request.
  (await cookies()).set(CONFIRMATION_COOKIE, data.reference, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  // E-mails are sent after the response: a slow provider never blocks the customer.
  after(async () => {
    const [summary, company, fr] = await Promise.all([
      getRequestSummary(data.reference),
      getCompany(),
      getTranslator("fr"),
    ]);
    if (!summary) return;
    const site = getPublicEnv().NEXT_PUBLIC_SITE_URL;
    const notify = getServerEnv().NOTIFY_EMAIL ?? company.email;
    const mails = [
      customerEmail(summary, locale, t, company),
      staffEmail(summary, fr, company, `${site}/fr/admin`, notify),
    ].filter((m) => m !== null);
    await Promise.all(mails.map(sendEmail));
  });

  redirect(`/${locale}/reserve/success/${data.reference}`);
}

export type LookupState = ActionState & { result?: LookupResult | null };

/** Status lookup — needs reference + phone, rate limited per IP. */
export async function lookupReservationAction(_: LookupState, formData: FormData): Promise<LookupState> {
  const t = await getTranslator(parseLocale(formData.get("locale")));
  const values = echoValues(formData);
  const parsed = lookupSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("booking.status.notFound"), values };
  if (!(await rateLimit("lookup:ip", await clientIp(), 10, 600))) return { error: t("errors.tooManyAttempts"), values };
  const result = await lookupRequest(parsed.data.reference, parsed.data.phone);
  if (!result) return { error: t("booking.status.notFound"), values };
  return { result, values };
}
