/**
 * Current version of each legal document. Bump the version (and add an
 * entry to the document's history in documents.ts) whenever a text changes:
 * reservations store the versions the customer accepted.
 */
export const LEGAL_VERSIONS = {
  rental: "cgl-2026-12-v0.1-draft",
  terms: "cgu-2026-12-v0.1-draft",
  privacy: "privacy-2026-12-v0.1-draft",
  cookies: "cookies-2026-12-v0.1-draft",
} as const;
