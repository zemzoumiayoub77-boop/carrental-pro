import { NextResponse, type NextRequest } from "next/server";
import { match } from "@formatjs/intl-localematcher";
import Negotiator from "negotiator";
import { defaultLocale, isLocale, LOCALE_COOKIE, locales } from "@/i18n/config";
import { updateAdminSession } from "@/lib/supabase/proxy";

function preferredLocale(request: NextRequest) {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  try {
    const languages = new Negotiator({
      headers: { "accept-language": request.headers.get("accept-language") ?? "" },
    }).languages();
    return match(languages, locales, defaultLocale);
  } catch {
    return defaultLocale;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/")[1];

  // 1. Every page lives under /fr, /ar or /en.
  if (!isLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  // 2. Staff area: refresh the session + optimistic login gate.
  //    Public pages never touch cookies so they stay static and cacheable.
  if (pathname === `/${first}/admin` || pathname.startsWith(`/${first}/admin/`)) {
    return updateAdminSession(request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except Next internals, API/auth route handlers and files with an extension.
    "/((?!_next/|api/|auth/|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
