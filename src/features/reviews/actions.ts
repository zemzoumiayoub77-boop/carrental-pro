"use server";

import { refresh, updateTag } from "next/cache";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { toUserFacingError } from "@/lib/errors";
import { echoValues, fieldErrorsFrom, formDataToObject, type ActionState } from "@/lib/form";
import { createPublicClient } from "@/lib/supabase/public";
import { clientIp, rateLimit } from "@/lib/rate-limit.server";
import { turnstileToken, verifyTurnstile } from "@/lib/turnstile.server";
import { SITE_URL } from "@/lib/site-url";
import { isSupabaseConfigured } from "@/lib/env";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { moderateSchema, reservationIdSchema, reviewIdSchema, submitReviewSchema } from "./schemas";
import { REVIEWS_TAG } from "./queries";

/**
 * Customer reviews.
 *  - submit: public, but only with a valid single-use link (checked by the
 *    database), plus Turnstile and a per-IP limit against abuse;
 *  - links and moderation: staff (owner, managers), enforced again in SQL.
 */

export type SubmitReviewState = ActionState & { done?: boolean };

export async function submitReviewAction(_: SubmitReviewState, formData: FormData): Promise<SubmitReviewState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const values = echoValues(formData);
  delete values["cf-turnstile-response"];

  const parsed = submitReviewSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const linkIssues = parsed.error.issues.filter((i) => i.message === "links");
    const fieldErrors = fieldErrorsFrom(parsed.error, { required: t("form.required"), invalid: t("form.invalid") });
    for (const issue of linkIssues) fieldErrors[String(issue.path[0])] = t("reviews.form.noLinks");
    if (parsed.error.issues.some((i) => i.path[0] === "rating")) fieldErrors.rating = t("reviews.form.ratingRequired");
    return {
      error: linkIssues.length ? t("reviews.form.noLinks") : t("form.fixErrors"),
      fieldErrors,
      values,
    };
  }
  if (!isSupabaseConfigured()) return { error: t("errors.generic"), values };

  const ip = await clientIp();
  const captcha = await verifyTurnstile(turnstileToken(formData), ip, "review");
  if (!captcha.ok) return { error: t(`captcha.${captcha.reason}`), values };
  if (!(await rateLimit("review:ip", ip, 5, 3600))) return { error: t("errors.tooManyAttempts"), values };

  const d = parsed.data;
  const { error } = await createPublicClient().rpc("submit_review", {
    p_token: d.token,
    p: {
      rating: d.rating,
      display_name: d.display_name,
      city: d.city ?? null,
      comment: d.comment,
      show_vehicle: d.show_vehicle,
      locale,
    },
  });
  if (error) {
    if (error.code === "23514") return { error: t("reviews.form.rejectedText"), values };
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[reviews] submit failed", error.code);
    return { error: t(e.key, e.values), values };
  }
  return { done: true };
}

export type ReviewLinkState = ActionState & { link?: string };

/** Creates (or replaces) the customer's personal link. The token is never stored or logged. */
export async function createReviewLinkAction(_: ReviewLinkState, formData: FormData): Promise<ReviewLinkState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = reservationIdSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };

  const { data: token, error } = await auth.supabase.rpc("create_review_invitation", {
    p_reservation_id: parsed.data.reservation_id,
  });
  if (error || !token) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[reviews] link failed", error?.code);
    return { error: t(e.key, e.values) };
  }
  const customerLocale = parseLocale(formData.get("customer_locale"));
  refresh();
  return { link: `${SITE_URL}/${customerLocale}/review/${token}` };
}

export async function moderateReviewAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = moderateSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };

  const { error } = await auth.supabase.rpc("moderate_review", {
    p_review_id: parsed.data.id,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason,
  });
  if (error) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[reviews] moderation failed", error.code, error.message);
    return { error: t(e.key, e.values) };
  }
  updateTag(REVIEWS_TAG);
  refresh();
  return { success: t(parsed.data.status === "approved" ? "reviews.admin.done.approved" : "reviews.admin.done.rejected") };
}

export async function deleteReviewAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const locale = parseLocale(formData.get("locale"));
  const t = await getTranslator(locale);
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return { error: t("errors.forbidden") };
  const parsed = reviewIdSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: t("errors.generic") };

  const { error } = await auth.supabase.rpc("delete_review", { p_review_id: parsed.data.id });
  if (error) {
    const e = toUserFacingError(error);
    if (e.key === "errors.generic") console.error("[reviews] delete failed", error.code, error.message);
    return { error: t(e.key, e.values) };
  }
  updateTag(REVIEWS_TAG);
  refresh();
  return { success: t("reviews.admin.done.deleted") };
}
