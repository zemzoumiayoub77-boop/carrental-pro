import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Cookie-less client with the publishable key, i.e. the `anon` role.
 * For public catalogue reads that can be cached and prerendered
 * (it never touches the request, so it works inside `use cache`).
 *
 * `noStore`: skip Next's fetch-level data cache (untagged, 15 min), so the
 * only cache is the surrounding tagged `use cache` entry, which `updateTag`
 * clears at once (used for reviews: a published review appears immediately).
 */
export function createPublicClient({ noStore = false }: { noStore?: boolean } = {}) {
  const env = getPublicEnv();
  return createSupabaseClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(noStore ? { global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) } } : {}),
  });
}
