import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import type { StaffRole } from "@/types/database";

/**
 * Authorization for Server Actions (which are public HTTP endpoints).
 * Same rules as requireStaff() for pages — active staff, completed 2FA when
 * enrolled, owner MFA policy — but returns null instead of redirecting so
 * the action can answer with a translated error.
 * RLS still applies to every query made with the returned client.
 */
export async function authorizeAction(roles: readonly StaffRole[]) {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const [{ data: profile }, { data: aal }] = await Promise.all([
    supabase.from("staff_profiles").select("id, role, is_active").eq("id", userId).maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (!profile?.is_active || !roles.includes(profile.role)) return null;

  const mfaEnrolled = aal?.nextLevel === "aal2";
  if (mfaEnrolled && aal?.currentLevel !== "aal2") return null;
  if (profile.role === "owner" && !mfaEnrolled && getServerEnv().AUTH_REQUIRE_OWNER_MFA) return null;

  return { supabase, staffId: profile.id, role: profile.role };
}
