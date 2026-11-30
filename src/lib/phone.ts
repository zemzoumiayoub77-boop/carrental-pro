/**
 * Normalise a phone number typed by a customer to E.164 (+212612345678).
 * Accepts Moroccan local formats (06…, 07…, 05…) and international ones
 * (+33…, 0033…). Returns null when the number cannot be valid.
 */
export function normalizePhone(input: string): string | null {
  let s = input.trim().replace(/[\s.\-()/]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  if (/^0[5-7]\d{8}$/.test(s)) s = `+212${s.slice(1)}`; // Moroccan local number
  if (/^\+2120\d{9}$/.test(s)) s = `+212${s.slice(5)}`; // "+212 06…" typed with the trunk 0
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** "+212661123456" → "+212 6 61 12 34 56" for display. */
export function formatPhone(e164: string): string {
  const m = /^\+212(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return m ? `+212 ${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}` : e164;
}
