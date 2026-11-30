import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import type { Database } from "@/types/database";

/**
 * PRIVILEGED client (service role): bypasses Row Level Security.
 *
 * Rules:
 *  - Only import from server code that has ALREADY validated input and
 *    authorized the caller (the `server-only` import makes any client-side
 *    import fail the build).
 *  - Prefer the user-scoped client (lib/supabase/server.ts) everywhere else.
 *  - Current uses: public reservation submission, rate limiting, staff invites.
 */
export function createAdminClient() {
  const env = getPublicEnv();
  const { SUPABASE_SECRET_KEY } = getServerEnv();
  return createSupabaseClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
