import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env.server";
import { isSupabaseConfigured } from "@/lib/env";
import { getLocale } from "@/i18n/server";
import type { StaffRole } from "@/types/database";

/**
 * Data Access Layer for authentication. Every admin page calls
 * requireStaff(): layouts alone are not a security boundary.
 */

export type CurrentStaff = {
  id: string;
  email: string | null;
  fullName: string;
  role: StaffRole;
  preferredLocale: string;
  /** Assurance level of this session and the highest level the user can reach. */
  aal: "aal1" | "aal2";
  mfaEnrolled: boolean;
};

/** Verified user id from the JWT (getClaims validates the signature). */
export const getSessionClaims = cache(async () => {
  // Always bind to the request first: authentication must never be
  // prerendered, whatever the configuration state. connection() also allows
  // the Supabase client to read the clock (token expiry) at request time.
  await connection();
  await cookies();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return null;
  return { userId: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

export const getCurrentStaff = cache(async (): Promise<CurrentStaff | null> => {
  const claims = await getSessionClaims();
  if (!claims) return null;

  const supabase = await createClient();
  const [{ data: profile }, { data: aal }] = await Promise.all([
    supabase
      .from("staff_profiles")
      .select("id, full_name, role, is_active, preferred_locale")
      .eq("id", claims.userId)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (!profile || !profile.is_active) return null;

  return {
    id: profile.id,
    email: claims.email,
    fullName: profile.full_name,
    role: profile.role,
    preferredLocale: profile.preferred_locale,
    aal: aal?.currentLevel === "aal2" ? "aal2" : "aal1",
    mfaEnrolled: aal?.nextLevel === "aal2",
  };
});

/**
 * Ensure the visitor is an active staff member with a complete session.
 *  - no session            → login
 *  - not (or no longer) staff → login with an explanation
 *  - 2FA enrolled, not done → 2FA challenge
 *  - owner without 2FA     → account page to enrol (unless allowed)
 */
export async function requireStaff(options: { allowOwnerWithoutMfa?: boolean } = {}): Promise<CurrentStaff> {
  const locale = await getLocale();
  const claims = await getSessionClaims();
  if (!claims) redirect(`/${locale}/admin/login`);

  const staff = await getCurrentStaff();
  if (!staff) redirect(`/${locale}/admin/login?error=not_staff`);

  if (staff.mfaEnrolled && staff.aal !== "aal2") redirect(`/${locale}/admin/mfa`);

  if (
    staff.role === "owner" &&
    !staff.mfaEnrolled &&
    !options.allowOwnerWithoutMfa &&
    getServerEnv().AUTH_REQUIRE_OWNER_MFA
  ) {
    redirect(`/${locale}/admin/account?mfa=required`);
  }

  return staff;
}

export function hasRole(staff: Pick<CurrentStaff, "role">, roles: readonly StaffRole[]): boolean {
  return roles.includes(staff.role);
}

/** Role groups used across the admin UI (mirrors the database policies). */
export const ROLES = {
  // The agent role is retired (database: private.is_staff() = owner or manager).
  staff: ["owner", "manager"],
  managers: ["owner", "manager"],
  owner: ["owner"],
} as const satisfies Record<string, readonly StaffRole[]>;
