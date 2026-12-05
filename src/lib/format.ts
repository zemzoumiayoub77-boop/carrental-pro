import { COMPANY_TIMEZONE, intlLocale, type Locale } from "@/i18n/config";
import type { I18nText } from "@/types/database";

/** Moroccan usage: "1 250 DH" (fr/en), "1 250 درهم" (ar, Western digits). */
const moneyNumberLocale: Record<Locale, string> = { fr: "fr-FR", ar: "fr-FR", en: "en-GB" };

export function formatMoney(amount: number, locale: Locale): string {
  const n = new Intl.NumberFormat(moneyNumberLocale[locale], {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return locale === "ar" ? `${n} درهم` : `${n} DH`;
}

export function formatNumber(value: number, locale: Locale): string {
  // Same grouping as amounts: "31 250" (fr-MA would print "31.250").
  return new Intl.NumberFormat(moneyNumberLocale[locale]).format(value);
}

/** Dates are always shown in the company's timezone, wherever the viewer is. */
export function formatDate(
  value: string | Date,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
): string {
  return new Intl.DateTimeFormat(intlLocale[locale], { timeZone: COMPANY_TIMEZONE, ...options }).format(
    typeof value === "string" ? new Date(value) : value,
  );
}

export function formatDateTime(value: string | Date, locale: Locale): string {
  return formatDate(value, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Pick the translation for a jsonb {fr, ar, en} value, falling back to French. */
export function localized(text: I18nText | null | undefined, locale: Locale): string {
  if (!text) return "";
  return text[locale]?.trim() || text.fr;
}

/**
 * Moroccan plates mix digits and an Arabic letter ("12345-ب-1"). The Unicode
 * bidi algorithm would display the trailing digit before the letter
 * ("12345-1-ب"); a left-to-right mark after each Arabic letter keeps the
 * order as written. Display only — never store the result.
 */
export function formatPlate(plate: string): string {
  return plate.replace(/([؀-ۿ])/g, "$1‎");
}

/** wa.me link with a prefilled message. Phone in E.164 (+212…). */
export function whatsappLink(phoneE164: string, message?: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${query}`;
}
