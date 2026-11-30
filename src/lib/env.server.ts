import "server-only";
import { z } from "zod";
import { MissingConfigError } from "./env";

const optional = z.preprocess((v) => (v === "" ? undefined : v), z.string().min(1).optional());

const serverSchema = z.object({
  // Supabase secret key (sb_secret_… or legacy service_role JWT). Bypasses RLS:
  // used only for the few server-side operations that require it.
  SUPABASE_SECRET_KEY: z.string().min(20),
  // Owners must enrol two-step verification before using the dashboard.
  AUTH_REQUIRE_OWNER_MFA: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  // Cloudflare Turnstile (anti-bot) secret. Required in production.
  TURNSTILE_SECRET_KEY: optional,
  // Transactional e-mail via Resend. Optional: without it e-mails are skipped (logged).
  RESEND_API_KEY: optional,
  EMAIL_FROM: optional,
  // Where new-request alerts go (defaults to the company e-mail in settings).
  NOTIFY_EMAIL: optional,
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    AUTH_REQUIRE_OWNER_MFA: process.env.AUTH_REQUIRE_OWNER_MFA || undefined,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    NOTIFY_EMAIL: process.env.NOTIFY_EMAIL,
  });
  if (!parsed.success) {
    throw new MissingConfigError(parsed.error.issues.map((i) => i.path.join(".")).join(", "));
  }
  cached = parsed.data;
  return cached;
}
