export const locales = ["fr", "ar", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "fr";

/** Cookie remembering an explicit language choice (set by the language switcher). */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const localeDirection: Record<Locale, "ltr" | "rtl"> = {
  fr: "ltr",
  ar: "rtl",
  en: "ltr",
};

/** BCP-47 tags used for Intl formatting. Morocco uses Western digits (0-9) in Arabic. */
export const intlLocale: Record<Locale, string> = {
  fr: "fr-MA",
  ar: "ar-MA-u-nu-latn",
  en: "en-GB",
};

export const localeLabel: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export const COMPANY_TIMEZONE = "Africa/Casablanca";
