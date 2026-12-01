/**
 * Field-level differences between two audit snapshots (jsonb rows).
 * Bookkeeping columns are ignored; values are shortened for display.
 */

const IGNORED = new Set(["updated_at", "created_at", "id", "search_vector"]);

export type FieldChange = { field: string; before: string; after: string };

export function formatValue(value: unknown, max = 120): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value.length > max ? `${value.slice(0, max)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  const json = JSON.stringify(value);
  return json.length > max ? `${json.slice(0, max)}…` : json;
}

export function diffRows(before: unknown, after: unknown): FieldChange[] {
  const b = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !IGNORED.has(k)).sort();
  const changes: FieldChange[] = [];
  for (const k of keys) {
    // A missing column and an empty one are the same for the reader.
    const bv = b[k] ?? null;
    const av = a[k] ?? null;
    if (JSON.stringify(bv) === JSON.stringify(av)) continue;
    changes.push({ field: k, before: formatValue(bv), after: formatValue(av) });
  }
  return changes;
}

/** A short human label for the changed row (reference, name…). */
export function rowLabel(row: unknown): string | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  for (const key of ["reference", "receipt_number", "full_name", "company_name", "plate_number", "slug", "reason"]) {
    if (typeof r[key] === "string" && r[key]) return r[key] as string;
  }
  if (r.name && typeof r.name === "object" && typeof (r.name as Record<string, unknown>).fr === "string") {
    return (r.name as Record<string, string>).fr;
  }
  return null;
}
