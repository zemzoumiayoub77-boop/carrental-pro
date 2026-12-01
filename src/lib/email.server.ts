import "server-only";
import { getServerEnv } from "./env.server";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string };

export type SendResult = {
  status: "sent" | "failed" | "skipped";
  /** Resend message id when sent. */
  providerId?: string;
  /** Short machine-readable reason (never personal data). */
  error?: string;
};

/**
 * Send a transactional e-mail through Resend's HTTP API.
 * - Without RESEND_API_KEY / EMAIL_FROM: "skipped" (nothing pretends to work).
 * - Provider error, timeout or network failure: "failed" — never throws, so
 *   a booking is never lost because of e-mail.
 * Logs contain the subject and recipient domain only.
 */
export async function sendEmail(email: Email, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  const { RESEND_API_KEY, EMAIL_FROM } = getServerEnv();
  const domain = email.to.split("@")[1] ?? "?";
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    console.info(`[email] skipped (no provider configured): "${email.subject}" → *@${domain}`);
    return { status: "skipped", error: "not_configured" };
  }
  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        reply_to: email.replyTo,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      let name = "";
      try {
        name = String(((await res.json()) as { name?: string }).name ?? "");
      } catch {
        name = "";
      }
      console.error(`[email] provider error ${res.status} ${name} for "${email.subject}" → *@${domain}`);
      return { status: "failed", error: `provider_${res.status}${name ? `_${name}` : ""}`.slice(0, 120) };
    }
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { status: "sent", providerId: data.id };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    console.error("[email] send failed", timeout ? "timeout" : e instanceof Error ? e.message : "error");
    return { status: "failed", error: timeout ? "timeout" : "network" };
  }
}

/** Escape text for safe inclusion in HTML e-mails. */
export function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
