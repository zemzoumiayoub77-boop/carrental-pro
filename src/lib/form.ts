import { z } from "zod";

/**
 * Shared Server Action form plumbing.
 *  - `ActionState` is what every form action returns to `useActionState`.
 *  - `values` echoes the submitted fields so the form keeps them on error
 *    (React resets uncontrolled forms after an action).
 */
export type ActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export const initialActionState: ActionState = {};

/** FormData → plain object; repeated keys (checkbox groups) become arrays. */
export function formDataToObject(formData: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [key, raw] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    const value = typeof raw === "string" ? raw : "";
    const existing = out[key];
    if (existing === undefined) out[key] = value;
    else out[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
  }
  return out;
}

/** Scalar echo of the submitted values (for defaultValue on re-render). */
export function echoValues(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, raw] of formData.entries()) {
    if (typeof raw === "string" && !key.startsWith("$ACTION")) out[key] = out[key] ? `${out[key]},${raw}` : raw;
  }
  return out;
}

// --- Zod field helpers for HTML forms --------------------------------------

/** Empty string → undefined (optional text inputs). */
export const optionalText = (max = 500) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

export const requiredText = (max = 200) => z.string().trim().min(1).max(max);

/** Checkbox: present ("on") → true, absent → false. */
export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const money = z.coerce.number().min(0).max(1_000_000).multipleOf(0.01);

export const intRange = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

/** Repeated checkbox values → string[]. */
export const stringList = z.preprocess(
  (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]),
  z.array(z.string().trim().min(1).max(40)).max(30),
);

/** {fr, ar, en} from fields `${prefix}_fr|_ar|_en`; French required. */
export function i18nFields(prefix: string, { required = true, max = 2000 } = {}) {
  const fr = required ? requiredText(max) : optionalText(max);
  return {
    [`${prefix}_fr`]: fr,
    [`${prefix}_ar`]: optionalText(max),
    [`${prefix}_en`]: optionalText(max),
  } as Record<string, z.ZodType>;
}

export function pickI18n(data: Record<string, unknown>, prefix: string) {
  const fr = data[`${prefix}_fr`] as string | undefined;
  if (!fr) return null;
  const value: { fr: string; ar?: string; en?: string } = { fr };
  const ar = data[`${prefix}_ar`] as string | undefined;
  const en = data[`${prefix}_en`] as string | undefined;
  if (ar) value.ar = ar;
  if (en) value.en = en;
  return value;
}

/** Map Zod issues to { field: message } using the provided translator. */
export function fieldErrorsFrom(
  error: z.ZodError,
  messages: { required: string; invalid: string },
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (!key || out[key]) continue;
    const isMissing =
      (issue.code === "too_small" && "minimum" in issue && issue.minimum === 1 && issue.origin === "string") ||
      (issue.code === "invalid_type" && issue.input === undefined);
    out[key] = isMissing ? messages.required : messages.invalid;
  }
  return out;
}

/**
 * Key for <form> elements driven by useActionState. React resets uncontrolled
 * forms after every action, and <select> elements fall back to the option
 * that was selected when they were first mounted. Re-keying the form with the
 * submitted values remounts it, so every field — selects included — shows
 * what the user just submitted.
 */
export function formKey(state: ActionState): string {
  return state.values ? JSON.stringify(state.values) : "initial";
}
