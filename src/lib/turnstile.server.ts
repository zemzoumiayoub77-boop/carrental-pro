import "server-only";
import { getServerEnv } from "./env.server";

/**
 * Verify a Cloudflare Turnstile token server-side.
 * - Production without a secret key: FAIL CLOSED (no unprotected public form).
 * - Development without a key: allowed, with a warning.
 */
export async function verifyTurnstile(token: string | null, ip: string | null): Promise<boolean> {
  const { TURNSTILE_SECRET_KEY } = getServerEnv();
  if (!TURNSTILE_SECRET_KEY) {
    if (process.env.NODE_ENV === "production") {
      console.error("[turnstile] TURNSTILE_SECRET_KEY is missing: public form submissions are refused.");
      return false;
    }
    console.warn("[turnstile] no secret key configured — check skipped (development only).");
    return true;
  }
  if (!token) return false;

  const body = new URLSearchParams({ secret: TURNSTILE_SECRET_KEY, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    console.error("[turnstile] verification request failed", e instanceof Error ? e.message : e);
    return false;
  }
}
