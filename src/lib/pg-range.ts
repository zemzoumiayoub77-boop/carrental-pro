/** Postgres timestamp text ("2026-12-04 10:00:00+00") → ISO string. */
export function pgTimestampToIso(value: string): string | null {
  const normalized = value
    .trim()
    .replace(" ", "T")
    .replace(/([+-]\d{2})$/, "$1:00")
    .replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** tstzrange text ('["2026-12-04 10:00:00+00","2026-12-08 12:00:00+00")') → { start, end }. */
export function parseTstzRange(range: string): { start: string; end: string } | null {
  const m = /^[[(]"?([^",]+)"?,"?([^")\]]+)"?[\])]$/.exec(range.trim());
  if (!m) return null;
  const start = pgTimestampToIso(m[1]);
  const end = pgTimestampToIso(m[2]);
  return start && end ? { start, end } : null;
}
