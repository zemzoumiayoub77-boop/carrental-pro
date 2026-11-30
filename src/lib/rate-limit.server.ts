import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerEnv } from "./env.server";

/** Client IP from the hosting proxy headers (first hop of X-Forwarded-For). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || null;
}

/**
 * Keys are HMAC-hashed: the rate_limits table never stores raw IPs or phone
 * numbers (data minimisation, Law 09-08).
 */
function hashKey(kind: string, value: string) {
  const secret = getServerEnv().SUPABASE_SECRET_KEY;
  return `${kind}:${createHmac("sha256", secret).update(value).digest("hex").slice(0, 32)}`;
}

/** Returns true when the call is allowed. Fails open on infrastructure errors (logged). */
export async function rateLimit(kind: string, value: string | null, max: number, windowSeconds: number) {
  if (!value) return true;
  const { data, error } = await createAdminClient().rpc("check_rate_limit", {
    p_key: hashKey(kind, value),
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit] check failed", error.message);
    return true;
  }
  return data === true;
}
