import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, getPublicEnv } from "@/lib/env";
import { PUBLIC_ADMIN_PAGES, parseAdminPath } from "@/lib/auth/redirect";
import type { Database } from "@/types/database";

/**
 * Runs in the proxy for /{locale}/admin/** only:
 *  1. refreshes the Supabase session and writes rotated cookies back;
 *  2. optimistic gate: no session → redirect to the login page.
 *
 * This is NOT the security boundary — every admin page re-checks the user
 * and role on the server (lib/auth/dal.ts), and RLS enforces it in the DB.
 */
export async function updateAdminSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured()) return response; // pages show a configuration message

  const env = getPublicEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  // getClaims() validates the JWT (and refreshes it when expired). Never use
  // getSession() for authorization on the server: it does not verify the token.
  const { data } = await supabase.auth.getClaims();

  const admin = parseAdminPath(request.nextUrl.pathname);
  const isPublicPage = admin && (PUBLIC_ADMIN_PAGES as readonly string[]).includes(admin.page);

  if (admin && !data?.claims && !isPublicPage) {
    const url = request.nextUrl.clone();
    url.pathname = `/${admin.locale}/admin/login`;
    url.search = "";
    if (admin.page) url.searchParams.set("next", request.nextUrl.pathname);
    const redirect = NextResponse.redirect(url);
    // keep any cookie changes (e.g. cleared expired session)
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  // Admin pages must never be cached by shared caches.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
