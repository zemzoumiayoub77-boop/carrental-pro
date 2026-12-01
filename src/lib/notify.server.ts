import "server-only";
import { createAdminClient } from "./supabase/admin";
import { sendEmail, type Email, type SendResult } from "./email.server";

export type NotificationKind = "request_customer" | "request_staff" | "confirmed" | "rejected" | "cancelled" | "invitation";

/**
 * Send one e-mail and record the attempt in notification_log (server key:
 * the log is append-only for the app). Never throws: e-mail problems must
 * not break the action that triggered them.
 */
export async function deliver(
  email: Email,
  meta: { kind: NotificationKind; locale: string; reservationId?: string | null; staffId?: string | null },
): Promise<SendResult> {
  const result = await sendEmail(email);
  try {
    const { error } = await createAdminClient()
      .from("notification_log")
      .insert({
        kind: meta.kind,
        reservation_id: meta.reservationId ?? null,
        staff_id: meta.staffId ?? null,
        recipient: email.to,
        subject: email.subject.slice(0, 300),
        locale: ["fr", "ar", "en"].includes(meta.locale) ? meta.locale : "fr",
        status: result.status,
        provider_id: result.providerId ?? null,
        error: result.error ?? null,
      });
    if (error) console.error("[notify] log insert failed", error.code);
  } catch (e) {
    console.error("[notify] log insert failed", e instanceof Error ? e.message : "error");
  }
  return result;
}
