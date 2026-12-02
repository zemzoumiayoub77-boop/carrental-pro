/**
 * Cloudflare Turnstile — shared rules (no secrets here).
 * Server verification lives in turnstile.server.ts.
 */

/** Actions sent by each public form; Siteverify echoes them back. */
export const TURNSTILE_ACTIONS = ["booking", "status_lookup", "login", "password_reset", "review"] as const;
export type TurnstileAction = (typeof TURNSTILE_ACTIONS)[number];

/**
 * Cloudflare's published dummy keys (always pass / always fail / already
 * spent). Fine on a development machine, refused in production.
 * https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */
export function isTestKey(key: string | undefined | null): boolean {
  return !!key && /^[123]x0{20,}AA$/.test(key);
}

export type TurnstileFailure =
  /** No token sent (widget not completed, or blocked by an extension). */
  | "missing"
  /** Token refused: forged, wrong site, wrong action. */
  | "invalid"
  /** Token older than 5 minutes or already used once. */
  | "expired"
  /** Cloudflare unreachable or internal error. Fails closed. */
  | "network"
  /** Server not configured correctly (no secret, test keys in production). */
  | "misconfigured";

export type TurnstileResult = { ok: true } | { ok: false; reason: TurnstileFailure };

export type SiteverifyResponse = {
  success?: boolean;
  "error-codes"?: string[];
  hostname?: string;
  action?: string;
};

/**
 * Turn a Siteverify answer into a decision. `expected` is checked only with
 * real keys (dummy keys answer with a fake hostname and an empty action).
 */
export function interpretSiteverify(
  data: SiteverifyResponse,
  expected: { action: TurnstileAction; hostname?: string; testKey: boolean },
): TurnstileResult {
  const codes = data["error-codes"] ?? [];
  if (data.success === true) {
    if (!expected.testKey) {
      if (data.action !== expected.action) return { ok: false, reason: "invalid" };
      if (expected.hostname && data.hostname && data.hostname !== expected.hostname) return { ok: false, reason: "invalid" };
    }
    return { ok: true };
  }
  if (codes.includes("timeout-or-duplicate")) return { ok: false, reason: "expired" };
  if (codes.includes("missing-input-secret") || codes.includes("invalid-input-secret")) return { ok: false, reason: "misconfigured" };
  if (codes.includes("internal-error")) return { ok: false, reason: "network" };
  if (codes.includes("missing-input-response")) return { ok: false, reason: "missing" };
  return { ok: false, reason: "invalid" };
}
