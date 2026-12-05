import { z } from "zod";
import { i18nFields, optionalText, requiredText } from "@/lib/form";
import { normalizePhone } from "@/lib/phone";

export const SOCIAL_NETWORKS = {
  instagram: ["instagram.com"],
  facebook: ["facebook.com", "fb.com"],
  tiktok: ["tiktok.com"],
} as const;
export type SocialNetwork = keyof typeof SOCIAL_NETWORKS;

export const HOURS_LINES = 4;

const phone = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) {
    ctx.addIssue({ code: "custom", message: "invalid" });
    return z.NEVER;
  }
  return p;
});

/** https URL on the network's own domain (or a subdomain), or empty. */
export function socialUrl(network: SocialNetwork) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim() : v),
    z
      .string()
      .max(300)
      .refine((value) => {
        try {
          const url = new URL(value);
          const host = url.hostname.toLowerCase();
          return (
            url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            SOCIAL_NETWORKS[network].some((d) => host === d || host.endsWith(`.${d}`))
          );
        } catch {
          return false;
        }
      }, "url")
      .optional(),
  );
}

const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const hoursFields = Object.fromEntries(
  Array.from({ length: HOURS_LINES }, (_, i) => i + 1).flatMap((n) =>
    (["fr", "ar", "en"] as const).map((l) => [`hours${n}_${l}`, optionalText(120)]),
  ),
);

export const settingsSchema = z
  .object({
    company_name: requiredText(120),
    phone,
    whatsapp_number: phone,
    email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
    city: requiredText(80),
    ...i18nFields("address", { max: 300 }),
    instagram: socialUrl("instagram"),
    facebook: socialUrl("facebook"),
    tiktok: socialUrl("tiktok"),
    ...hoursFields,
    min_rental_days: int(1, 60),
    max_rental_days: int(1, 365),
    min_notice_hours: int(0, 168),
    buffer_minutes: int(0, 1440),
    max_pending_per_customer: int(1, 20),
    default_deposit_mad: z.coerce.number().min(0).max(100_000).multipleOf(0.01),
    legal_rc: optionalText(40),
    legal_ice: optionalText(40),
    legal_if: optionalText(40),
    legal_patente: optionalText(40),
    // Empty → the default prefix (HPC-2026-0001)
    contract_prefix: z.preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? v : "HPC"),
      z.string().trim().toUpperCase().regex(/^[A-Z]{2,6}$/),
    ),
    contract_terms_fr: optionalText(12000),
    contract_terms_ar: optionalText(12000),
  })
  .refine((d) => d.max_rental_days >= d.min_rental_days, { path: ["max_rental_days"], message: "maxBelowMin" });

export type SettingsInput = z.infer<typeof settingsSchema>;

/** Opening-hours lines from the form: a line is kept when French is filled. */
export function hoursFromInput(d: Record<string, unknown>) {
  const lines = [];
  for (let n = 1; n <= HOURS_LINES; n++) {
    const fr = d[`hours${n}_fr`] as string | undefined;
    if (!fr) continue;
    const line: { fr: string; ar?: string; en?: string } = { fr };
    const ar = d[`hours${n}_ar`] as string | undefined;
    const en = d[`hours${n}_en`] as string | undefined;
    if (ar) line.ar = ar;
    if (en) line.en = en;
    lines.push(line);
  }
  return { lines };
}
