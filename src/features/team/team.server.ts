import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/lib/env";
import type { Locale } from "@/i18n/config";
import type { StaffRole } from "@/types/database";

/**
 * Staff accounts. PRIVILEGED: uses the service-role client for Supabase Auth
 * administration (invitation links, bans, deleting unused invitations).
 * Every exported function must only be called from a Server Action that has
 * ALREADY checked the caller is an owner with a complete session
 * (authorizeAction(ROLES.owner)). Role and active-state changes still go
 * through admin_update_staff() with the owner's own session, so the database
 * rules (owner only, last owner, not yourself) and the audit log apply.
 */

export type TeamMember = {
  id: string;
  fullName: string;
  email: string | null;
  role: StaffRole;
  isActive: boolean;
  /** Invited and never signed in. */
  invited: boolean;
  lastSignInAt: string | null;
};

export type TeamError = "emailTaken" | "alreadyJoined" | "cannotRevokeJoined" | "inviteFailed" | "notFound";

/** Ban long enough to be permanent; lifted with "none". */
const BAN_FOREVER = "876000h";

export async function listTeam(): Promise<TeamMember[]> {
  const supabase = await createClient();
  const { data: profiles, error } = await supabase
    .from("staff_profiles")
    .select("id, full_name, role, is_active, created_at")
    .order("created_at");
  if (error) throw new Error(`listTeam: ${error.message}`);

  const admin = createAdminClient();
  const users = new Map<string, { email: string | null; lastSignInAt: string | null }>();
  for (let page = 1; page <= 10; page++) {
    const { data, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (listError) throw new Error(`listTeam users: ${listError.message}`);
    for (const u of data.users) users.set(u.id, { email: u.email ?? null, lastSignInAt: u.last_sign_in_at ?? null });
    if (data.users.length < 200) break;
  }

  return (profiles ?? []).map((p) => {
    const u = users.get(p.id);
    return {
      id: p.id,
      fullName: p.full_name,
      email: u?.email ?? null,
      role: p.role,
      isActive: p.is_active,
      invited: !u?.lastSignInAt,
      lastSignInAt: u?.lastSignInAt ?? null,
    };
  });
}

/** Personal link that signs the person in once and asks for a password. */
function inviteUrl(hashedToken: string, locale: Locale) {
  const url = new URL("/auth/callback", getPublicEnv().NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("token_hash", hashedToken);
  url.searchParams.set("type", "invite");
  url.searchParams.set("next", `/${locale}/admin`);
  return url.toString();
}

/**
 * Create the account (no e-mail is sent: automatic e-mails arrive with
 * Resend in phase 7) and return the one-time invitation link.
 */
export async function createInvitation(input: {
  email: string;
  fullName: string;
  role: StaffRole;
  locale: Locale;
}): Promise<{ ok: true; link: string; userId: string } | { ok: false; error: TeamError }> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "invite",
    email: input.email,
    options: { data: { full_name: input.fullName } },
  });
  if (error || !data?.user) {
    if (error?.code === "email_exists" || error?.status === 422) return { ok: false, error: "emailTaken" };
    console.error("[team] invite failed", error?.status, error?.code);
    return { ok: false, error: "inviteFailed" };
  }

  // The role lives in app_metadata (not editable by the user) and in staff_profiles.
  await admin.auth.admin.updateUserById(data.user.id, {
    app_metadata: { staff_role: input.role, full_name: input.fullName },
  });
  const { error: profileError } = await admin
    .from("staff_profiles")
    .insert({ id: data.user.id, full_name: input.fullName, role: input.role });
  if (profileError) {
    // Do not leave an account without a profile behind.
    await admin.auth.admin.deleteUser(data.user.id);
    console.error("[team] profile insert failed", profileError.code);
    return { ok: false, error: profileError.code === "23505" ? "emailTaken" : "inviteFailed" };
  }
  return { ok: true, link: inviteUrl(data.properties.hashed_token, input.locale), userId: data.user.id };
}

/** New link for someone who has not signed in yet (the old one stops working). */
export async function renewInvitation(
  userId: string,
  locale: Locale,
): Promise<{ ok: true; link: string; name: string; email: string; role: StaffRole } | { ok: false; error: TeamError }> {
  const admin = createAdminClient();
  const { data: found } = await admin.auth.admin.getUserById(userId);
  const user = found?.user;
  if (!user?.email) return { ok: false, error: "notFound" };
  if (user.last_sign_in_at) return { ok: false, error: "alreadyJoined" };

  const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email: user.email });
  if (error || !data?.properties) {
    console.error("[team] renew failed", error?.status, error?.code);
    return { ok: false, error: "inviteFailed" };
  }
  const { data: profile } = await admin.from("staff_profiles").select("full_name, role").eq("id", userId).maybeSingle();
  return {
    ok: true,
    link: inviteUrl(data.properties.hashed_token, locale),
    name: profile?.full_name ?? user.email,
    email: user.email,
    role: profile?.role ?? "agent",
  };
}

/** Remove an invitation that was never used (deletes the unused account). */
export async function revokeInvitation(userId: string): Promise<{ ok: true } | { ok: false; error: TeamError }> {
  const admin = createAdminClient();
  const { data: found } = await admin.auth.admin.getUserById(userId);
  if (!found?.user) return { ok: false, error: "notFound" };
  if (found.user.last_sign_in_at) return { ok: false, error: "cannotRevokeJoined" };
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("[team] revoke failed", error.status, error.code);
    return { ok: false, error: "inviteFailed" };
  }
  return { ok: true };
}

/**
 * Block or unblock sign-in at the Auth level, in addition to is_active
 * (which RLS already enforces): a deactivated person cannot refresh a session.
 */
export async function setSignInBlocked(userId: string, blocked: boolean) {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: blocked ? BAN_FOREVER : "none" });
  if (error) console.error("[team] ban update failed", error.status, error.code);
  return !error;
}
