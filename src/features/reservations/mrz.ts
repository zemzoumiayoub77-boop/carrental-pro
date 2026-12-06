import { parse, type ParseResult } from "mrz";

/**
 * MRZ (machine-readable zone) → customer fields. Pure functions: the OCR
 * itself runs in the browser (id-scanner.tsx); this turns the OCR text into
 * checked fields. Formats: TD1 (ID cards: Moroccan CIN back, 3 × 30),
 * TD3 (passports, 2 × 44) and TD2 (2 × 36).
 */

export type MrzFields = {
  documentType: "national_id" | "passport";
  /** Number to keep on file: the CIN number (e.g. "BE123456") for Moroccan ID cards, else the document number. */
  idNumber: string;
  documentNumber: string;
  lastName: string;
  firstName: string;
  fullName: string;
  /** ISO yyyy-mm-dd */
  birthDate: string | null;
  expiryDate: string | null;
  sex: "M" | "F" | null;
  /** ICAO code, e.g. MAR */
  nationalityCode: string | null;
  issuingState: string | null;
  /** All check digits match. */
  valid: boolean;
  /** Fields whose check digit failed (to double-check by eye). */
  invalidFields: string[];
};

const LENGTHS = { TD1: [30, 3], TD2: [36, 2], TD3: [44, 2] } as const;

/** OCR text → candidate MRZ lines (only A–Z, 0–9 and <). */
export function cleanMrzLines(text: string): string[] {
  return text
    .toUpperCase()
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/[«‹⟨(\[{]/g, "<")
        .replace(/\s+/g, "")
        .replace(/[^A-Z0-9<]/g, ""),
    )
    .filter((l) => l.length >= 26 && (l.includes("<") || /\d{6}/.test(l)));
}

/**
 * OCR reads the thin "<" fillers as L, K or C and gets their count wrong, which
 * shifts the final check digit. Fillers are restored, then the line is brought
 * to its exact length by growing / shrinking its longest run of "<".
 */
export function normalizeMrzLine(line: string, length: number) {
  let s = line;
  // L / K / C squeezed between fillers.
  for (let i = 0; i < 3; i++) s = s.replace(/<[LKC]{1,2}(?=<)/g, (m) => "<".repeat(m.length));
  // A long trailing run (optionally followed by the final check digit) is filler.
  s = s.replace(/[<LKC]{6,}(?=\d?$)/, (m) => "<".repeat(m.length));
  s = s.replace(/<[LKC]+(?=\d?$)/, (m) => "<".repeat(m.length));
  if (s.length === length) return s;
  const runs = [...s.matchAll(/<{2,}/g)].sort((a, b) => b[0].length - a[0].length);
  const run = runs[0];
  if (run && run.index !== undefined) {
    const size = Math.max(1, run[0].length + length - s.length);
    s = s.slice(0, run.index) + "<".repeat(size) + s.slice(run.index + run[0].length);
  }
  return s.length >= length ? s.slice(0, length) : s.padEnd(length, "<");
}

/** Positions that can only hold digits (dates and check digits), per format and line. */
const DIGITS: Record<keyof typeof LENGTHS, number[][]> = {
  TD1: [[14], [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 29], []],
  TD2: [[], [9, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 35]],
  TD3: [[], [9, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 42, 43]],
};
const AS_DIGIT: Record<string, string> = { O: "0", D: "0", Q: "0", U: "0", I: "1", L: "1", Z: "2", A: "4", S: "5", G: "6", T: "7", B: "8" };

function fixDigits(lines: string[], format: keyof typeof LENGTHS) {
  return lines.map((line, i) => {
    const chars = [...line];
    for (const p of DIGITS[format][i] ?? []) if (AS_DIGIT[chars[p]]) chars[p] = AS_DIGIT[chars[p]];
    return chars.join("");
  });
}

const score = (r: ParseResult) => r.details.filter((d) => d.valid).length - (r.valid ? 0 : 0.5);

/** Tries every plausible format on the cleaned lines and keeps the best parse. */
export function parseMrzText(text: string): MrzFields | null {
  const lines = cleanMrzLines(text);
  let best: ParseResult | null = null;
  for (const [format, [length, count]] of Object.entries(LENGTHS) as [keyof typeof LENGTHS, readonly [number, number]][]) {
    for (let i = 0; i + count <= lines.length; i++) {
      const group = lines.slice(i, i + count);
      // Allow missing / extra characters (mostly in the fillers).
      if (group.some((l) => Math.abs(l.length - length) > 8)) continue;
      try {
        const r = parse(fixDigits(group.map((l) => normalizeMrzLine(l, length)), format), { autocorrect: true });
        if (!best || score(r) > score(best)) best = r;
      } catch {
        /* not this format */
      }
    }
  }
  return best ? toFields(best) : null;
}

/** YYMMDD → yyyy-mm-dd. Birth dates are in the past; expiry dates in this century. */
export function mrzDate(value: string | null | undefined, kind: "birth" | "expiry", now = new Date()): string | null {
  if (!value || !/^\d{6}$/.test(value)) return null;
  const yy = Number(value.slice(0, 2));
  const mm = Number(value.slice(2, 4));
  const dd = Number(value.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const century = kind === "expiry" ? 2000 : yy > now.getFullYear() % 100 ? 1900 : 2000;
  return `${century + yy}-${value.slice(2, 4)}-${value.slice(4, 6)}`;
}

const name = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/</g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());

/** Moroccan CIN number: 1–2 letters + digits (e.g. BE123456, A123456). */
const CIN = /^[A-Z]{1,2}\d{3,7}$/;

function toFields(r: ParseResult): MrzFields {
  const f = r.fields;
  const code = (f.documentCode ?? "").replace(/</g, "");
  const documentType = code.startsWith("P") ? "passport" : "national_id";
  const documentNumber = (r.documentNumber ?? f.documentNumber ?? "").replace(/</g, "");
  const optional = [f.optional, f.optional1, f.optional2, f.personalNumber]
    .map((o) => (o ?? "").replace(/</g, ""))
    .find((o) => CIN.test(o));
  const idNumber = documentType === "national_id" && f.issuingState === "MAR" && optional ? optional : documentNumber;
  const lastName = name(f.lastName);
  const firstName = name(f.firstName);
  // "birthDateCheckDigit" → "birthDate": the field to double-check on the card.
  const invalidFields = r.details.filter((d) => !d.valid && d.field).map((d) => (d.field as string).replace(/CheckDigit$/, ""));
  return {
    documentType,
    idNumber,
    documentNumber,
    lastName,
    firstName,
    fullName: [firstName, lastName].filter(Boolean).join(" "),
    birthDate: mrzDate(f.birthDate, "birth"),
    expiryDate: mrzDate(f.expirationDate, "expiry"),
    sex: f.sex === "male" || f.sex === "M" ? "M" : f.sex === "female" || f.sex === "F" ? "F" : null,
    nationalityCode: f.nationality?.replace(/</g, "") || null,
    issuingState: f.issuingState?.replace(/</g, "") || null,
    valid: r.valid,
    invalidFields: [...new Set(invalidFields)],
  };
}

/** Nationality as staff type it on the form (French), from the ICAO code. */
const NATIONALITIES: Record<string, string> = {
  MAR: "Marocaine",
  FRA: "Française",
  ESP: "Espagnole",
  BEL: "Belge",
  NLD: "Néerlandaise",
  DEU: "Allemande",
  D: "Allemande",
  ITA: "Italienne",
  PRT: "Portugaise",
  GBR: "Britannique",
  USA: "Américaine",
  CAN: "Canadienne",
  CHE: "Suisse",
  DZA: "Algérienne",
  TUN: "Tunisienne",
  SEN: "Sénégalaise",
};
export const nationalityName = (code: string | null) => (code ? (NATIONALITIES[code] ?? code) : "");
