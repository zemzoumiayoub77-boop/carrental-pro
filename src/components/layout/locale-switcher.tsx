"use client";

import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALE_COOKIE, localeLabel, locales, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/** Plain links (crawlable, work without JS); remembers the choice in a cookie. */
export function LocaleSwitcher({
  current,
  label,
  className,
}: {
  current: Locale;
  label: string;
  className?: string;
}) {
  const pathname = usePathname();
  const rest = pathname.split("/").slice(2).join("/");

  return (
    <nav aria-label={label} className={cn("flex items-center gap-1", className)}>
      <Languages aria-hidden className="size-4 text-slate-500" />
      {locales.map((locale) => (
        <a
          key={locale}
          href={`/${locale}${rest ? `/${rest}` : ""}`}
          hrefLang={locale}
          lang={locale}
          aria-current={locale === current ? "true" : undefined}
          onClick={() => {
            document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
          }}
          className={cn(
            "rounded-md px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            locale === current && "bg-slate-100 text-slate-900",
          )}
        >
          {locale === "ar" ? localeLabel.ar : locale.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}
