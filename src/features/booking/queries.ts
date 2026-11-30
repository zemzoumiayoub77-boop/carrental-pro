import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/env";
import { CATALOGUE_TAG } from "@/features/fleet/constants";

/** Active extras offered in the booking form (anonymous, cached with the catalogue). */
export async function getPublicExtras() {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");
  if (!isSupabaseConfigured()) return [];
  const { data } = await createPublicClient()
    .from("extras")
    .select("id, name, description, price_mad, pricing, max_quantity")
    .eq("is_active", true)
    .order("sort_order");
  return (data ?? []).map((x) => ({ ...x, price_mad: Number(x.price_mad) }));
}
