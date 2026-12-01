import { LEGAL_VERSIONS } from "./versions";

/**
 * Legal documents of the public website. ALL ARE DRAFTS: they must be
 * reviewed and approved by a lawyer qualified in Moroccan law before the
 * site goes live (see docs/DEPLOYMENT_CHECKLIST.md). Pages show a visible
 * draft banner as long as `status` is "draft".
 *
 * Texts live in content.{fr,ar,en}.ts. Placeholders filled at render time
 * from the company settings: {company} {address} {city} {email} {phone} {whatsapp}.
 */

export type LegalDocId = "rental" | "terms" | "privacy" | "cookies";

export type LegalSection = { title: string; paragraphs: string[] };
export type LegalText = { title: string; metaDescription: string; intro?: string; sections: LegalSection[] };
export type LegalContent = Record<LegalDocId, LegalText>;

export type LegalDocMeta = {
  id: LegalDocId;
  /** Public path (without locale). */
  path: "/terms" | "/terms-of-use" | "/privacy" | "/cookies";
  version: string;
  status: "draft" | "approved";
  /** ISO date of the current version. */
  updated: string;
  history: { version: string; date: string; note: string }[];
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDocMeta> = {
  rental: {
    id: "rental",
    path: "/terms",
    version: LEGAL_VERSIONS.rental,
    status: "draft",
    updated: "2026-12-01",
    history: [
      { version: "cgl-2026-11-model", date: "2026-11-30", note: "Texte modèle initial (site en construction)." },
      { version: LEGAL_VERSIONS.rental, date: "2026-12-01", note: "Brouillon complet à faire valider par un juriste." },
    ],
  },
  terms: {
    id: "terms",
    path: "/terms-of-use",
    version: LEGAL_VERSIONS.terms,
    status: "draft",
    updated: "2026-12-01",
    history: [{ version: LEGAL_VERSIONS.terms, date: "2026-12-01", note: "Premier brouillon." }],
  },
  privacy: {
    id: "privacy",
    path: "/privacy",
    version: LEGAL_VERSIONS.privacy,
    status: "draft",
    updated: "2026-12-01",
    history: [
      { version: "privacy-2026-11-model", date: "2026-11-30", note: "Texte modèle initial (site en construction)." },
      { version: LEGAL_VERSIONS.privacy, date: "2026-12-01", note: "Brouillon complet à faire valider par un juriste." },
    ],
  },
  cookies: {
    id: "cookies",
    path: "/cookies",
    version: LEGAL_VERSIONS.cookies,
    status: "draft",
    updated: "2026-12-01",
    history: [{ version: LEGAL_VERSIONS.cookies, date: "2026-12-01", note: "Premier brouillon." }],
  },
};

export const LEGAL_ORDER: LegalDocId[] = ["rental", "terms", "privacy", "cookies"];

/** Replace {placeholders} with company details. Unknown placeholders stay visible. */
export function fillPlaceholders(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
