import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

/** Admin pages reachable without a session. */
export const PUBLIC_ADMIN_PAGES = ["login", "forgot-password"] as const;

const ADMIN_PATH = /^\/(fr|ar|en)\/admin(?:\/[a-z0-9\-/]*)?$/;

/**
 * Validate a post-login `next` parameter. Only same-site admin paths are
 * accepted — this blocks open redirects such as `?next=//evil.example`.
 */
export function safeAdminPath(next: unknown, locale: Locale = defaultLocale): string {
  if (typeof next === "string" && ADMIN_PATH.test(next) && !next.includes("//")) return next;
  return `/${locale}/admin`;
}

export function adminPath(locale: Locale, page = ""): string {
  return `/${locale}/admin${page ? `/${page}` : ""}`;
}

/** Parse `/fr/admin/xyz` → { locale: "fr", page: "xyz" }. */
export function parseAdminPath(pathname: string): { locale: Locale; page: string } | null {
  const [, maybeLocale, segment, ...rest] = pathname.split("/");
  if (!isLocale(maybeLocale) || segment !== "admin") return null;
  return { locale: maybeLocale, page: rest.join("/") };
}
