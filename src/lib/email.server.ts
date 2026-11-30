import "server-only";
import { getServerEnv } from "./env.server";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string };

/**
 * Send a transactional e-mail through Resend's HTTP API.
 * Without RESEND_API_KEY / EMAIL_FROM the e-mail is skipped and logged
 * (subject + recipient domain only — never personal data in logs).
 */
export async function sendEmail(email: Email): Promise<boolean> {
  const { RESEND_API_KEY, EMAIL_FROM } = getServerEnv();
  const domain = email.to.split("@")[1] ?? "?";
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    console.info(`[email] skipped (no provider configured): "${email.subject}" → *@${domain}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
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
    if (!res.ok) console.error(`[email] provider error ${res.status} for "${email.subject}"`);
    return res.ok;
  } catch (e) {
    console.error("[email] send failed", e instanceof Error ? e.message : e);
    return false;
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
