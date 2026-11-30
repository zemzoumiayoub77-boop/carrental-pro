import "server-only";
import { cache } from "react";
import type { Locale } from "./config";
import { createTranslator, type Messages } from "./translator";
import fr from "@/messages/fr.json";

const loaders: Record<Locale, () => Promise<Messages>> = {
  fr: async () => fr,
  ar: () => import("@/messages/ar.json").then((m) => m.default),
  en: () => import("@/messages/en.json").then((m) => m.default),
};

export const getMessages = cache(async (locale: Locale): Promise<Messages> => loaders[locale]());

/** Translator for an explicit locale (Server Actions, Route Handlers). */
export async function getTranslator(locale: Locale) {
  return createTranslator(await getMessages(locale));
}
