import "server-only";
import type { Metadata } from "next";
import { getLocale, getT } from "@/i18n/server";
import type { MessageKey } from "@/i18n/translator";

/** Title, description, canonical and hreflang for a simple public page. */
export async function pageMetadata(path: string, title: MessageKey, description: MessageKey): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getT();
  return {
    title: t(title),
    description: t(description),
    alternates: {
      canonical: `/${locale}${path}`,
      languages: { fr: `/fr${path}`, ar: `/ar${path}`, en: `/en${path}`, "x-default": `/fr${path}` },
    },
  };
}

/** Date the legal texts were last changed (shown on the pages). */
export const LEGAL_UPDATED = "2026-12-01";
