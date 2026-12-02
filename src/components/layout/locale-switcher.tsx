"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALE_COOKIE, localeLabel, locales, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

type Props = {
  current: Locale;
  label: string;
  className?: string;
  tone?: "light" | "dark";
  /** Hide the globe icon on phones (narrow bars). */
  compact?: boolean;
};

/**
 * Plain links (crawlable, work without JS); remembers the choice in a cookie.
 * The current URL is only known at request time on dynamic pages, so the
 * prerendered fallback links to each language's home page.
 */
export function LocaleSwitcher(props: Props) {
  return (
    <Suspense fallback={<Links {...props} pathFor={(l) => `/${l}`} />}>
      <CurrentPathLinks {...props} />
    </Suspense>
  );
}

function CurrentPathLinks(props: Props) {
  const pathname = usePathname();
  // Keep the query too (chosen dates, filters, vehicle): switching language no longer resets the search.
  const query = useSearchParams().toString();
  const rest = pathname.split("/").slice(2).join("/");
  return <Links {...props} pathFor={(l) => `/${l}${rest ? `/${rest}` : ""}${query ? `?${query}` : ""}`} />;
}

function Links({
  current,
  label,
  className,
  tone = "light",
  compact = false,
  pathFor,
}: Props & { pathFor: (l: Locale) => string }) {
  const dark = tone === "dark";
  return (
    <nav aria-label={label} className={cn("flex items-center gap-1", className)}>
      <Languages
        aria-hidden
        className={cn("size-4", dark ? "text-white/50" : "text-slate-500", compact && "hidden sm:block")}
      />
      {locales.map((locale) => (
        <a
          key={locale}
          href={pathFor(locale)}
          hrefLang={locale}
          lang={locale}
          aria-current={locale === current ? "true" : undefined}
          onClick={() => {
            document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
          }}
          className={cn(
            "rounded-md px-2 py-1 text-sm font-medium",
            dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            locale === current && (dark ? "bg-white/10 text-gold-400" : "bg-slate-100 text-slate-900"),
          )}
        >
          {locale === "ar" ? localeLabel.ar : locale.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}
