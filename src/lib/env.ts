import { z } from "zod";
import { SITE_URL } from "./site-url";

/**
 * Environment validation. Public values (NEXT_PUBLIC_*) are inlined into the
 * browser bundle by Next.js — never put a secret behind that prefix.
 * Server-only secrets live in lib/env.server.ts.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
});

export type PublicEnv = z.infer<typeof publicSchema>;

export class MissingConfigError extends Error {
  constructor(details: string) {
    super(`Missing or invalid configuration: ${details}. Copy .env.example to .env.local and fill it in.`);
    this.name = "MissingConfigError";
  }
}

let cached: PublicEnv | undefined;

export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  // Each variable is referenced explicitly so Next.js can inline it.
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    // Explicit URL, else Vercel's deployment URL, else localhost (see site-url.ts).
    NEXT_PUBLIC_SITE_URL: SITE_URL,
  });
  if (!parsed.success) {
    throw new MissingConfigError(parsed.error.issues.map((i) => i.path.join(".")).join(", "));
  }
  cached = parsed.data;
  return cached;
}

export function isSupabaseConfigured(): boolean {
  try {
    getPublicEnv();
    return true;
  } catch {
    return false;
  }
}
