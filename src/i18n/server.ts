import "server-only";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "./config";
import { getTranslator } from "./messages";

/**
 * Current locale from the `[locale]` root segment (Server Components only).
 * Server Actions receive the locale explicitly instead.
 */
export async function getLocale(): Promise<Locale> {
  const value = await rootLocale();
  if (!isLocale(value)) notFound();
  return value;
}

/** Server-side translator for the current page's locale. */
export async function getT() {
  return getTranslator(await getLocale());
}
