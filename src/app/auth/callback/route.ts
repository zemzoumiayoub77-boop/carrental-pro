import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { parseAdminPath, safeAdminPath } from "@/lib/auth/redirect";

const OTP_TYPES: EmailOtpType[] = ["invite", "recovery", "email", "email_change", "magiclink", "signup"];

/**
 * Landing point for links sent by Supabase Auth (staff invitations,
 * password recovery). Exchanges the one-time code for a session cookie,
 * then sends the user to a validated admin path — never an arbitrary URL.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeAdminPath(url.searchParams.get("next"));
  const locale = parseAdminPath(next)?.locale ?? "fr";
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const fail = NextResponse.redirect(new URL(`/${locale}/admin/login?error=link_expired`, url.origin));

  try {
    const supabase = await createClient();
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return fail;
    } else if (tokenHash && type && OTP_TYPES.includes(type)) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (error) return fail;
    } else {
      return fail;
    }
  } catch {
    return fail;
  }

  // Invited staff must choose a password first.
  const destination = url.searchParams.get("type") === "invite" ? `/${locale}/admin/reset-password` : next;
  return NextResponse.redirect(new URL(destination, url.origin));
}
