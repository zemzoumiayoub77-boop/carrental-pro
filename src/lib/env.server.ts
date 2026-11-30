import "server-only";
import { z } from "zod";
import { MissingConfigError } from "./env";

const serverSchema = z.object({
  // Supabase secret key (sb_secret_… or legacy service_role JWT). Bypasses RLS:
  // used only for the few server-side operations that require it.
  SUPABASE_SECRET_KEY: z.string().min(20),
  // Owners must enrol two-step verification before using the dashboard.
  AUTH_REQUIRE_OWNER_MFA: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    AUTH_REQUIRE_OWNER_MFA: process.env.AUTH_REQUIRE_OWNER_MFA || undefined,
  });
  if (!parsed.success) {
    throw new MissingConfigError(parsed.error.issues.map((i) => i.path.join(".")).join(", "));
  }
  cached = parsed.data;
  return cached;
}
