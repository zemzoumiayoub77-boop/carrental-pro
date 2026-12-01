import "server-only";
import { appEnv } from "./app-env";
import { getServerEnv } from "./env.server";
import { getPublicEnv } from "./env";
import { interpretSiteverify, isTestKey, type SiteverifyResponse, type TurnstileAction, type TurnstileResult } from "./turnstile";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Verify a Turnstile token on the server — the widget alone protects nothing.
 *
 * Modes (APP_ENV, see app-env.ts):
 *  - production / staging: a real secret is REQUIRED; missing secret or
 *    Cloudflare test keys → every submission refused (fail closed).
 *  - development: test keys allowed; without any key the check is skipped
 *    with a warning, so the app runs on a fresh machine.
 * Network problems fail closed everywhere (one quick retry first).
 * Logs never contain the token, the secret or personal data.
 */
export async function verifyTurnstile(
  token: string | null,
  ip: string | null,
  action: TurnstileAction,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileResult> {
  const { TURNSTILE_SECRET_KEY: secret } = getServerEnv();
  const env = appEnv();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  if (!secret) {
    if (env === "development") {
      console.warn(`[turnstile] no secret key — check skipped for "${action}" (development only).`);
      return { ok: true };
    }
    console.error(`[turnstile] TURNSTILE_SECRET_KEY missing in ${env}: "${action}" refused.`);
    return { ok: false, reason: "misconfigured" };
  }
  const testKey = isTestKey(secret) || isTestKey(siteKey);
  if (testKey && env !== "development") {
    console.error(`[turnstile] Cloudflare TEST keys used in ${env}: "${action}" refused. Configure real keys.`);
    return { ok: false, reason: "misconfigured" };
  }

  if (!token || token.length > 2048) return { ok: false, reason: "missing" };

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  let data: SiteverifyResponse | null = null;
  for (let attempt = 1; attempt <= 2 && !data; attempt++) {
    try {
      const res = await fetchImpl(SITEVERIFY, { method: "POST", body, signal: AbortSignal.timeout(6000) });
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
      data = (await res.json()) as SiteverifyResponse;
    } catch (e) {
      console.error(`[turnstile] siteverify attempt ${attempt} failed:`, e instanceof Error ? e.message : "error");
    }
  }
  if (!data) return { ok: false, reason: "network" };

  let hostname: string | undefined;
  try {
    hostname = new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL).hostname;
  } catch {
    hostname = undefined;
  }
  const result = interpretSiteverify(data, { action, hostname, testKey });
  if (!result.ok) {
    console.warn(`[turnstile] "${action}" refused: ${result.reason} (${(data["error-codes"] ?? []).join(",") || "check"})`);
  }
  return result;
}

/** The token field added by the widget to the submitted form. */
export function turnstileToken(formData: FormData): string | null {
  const v = formData.get("cf-turnstile-response");
  return typeof v === "string" && v ? v : null;
}
