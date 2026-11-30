import { z } from "zod";
import { checkbox, optionalText, requiredText } from "@/lib/form";
import { normalizePhone } from "@/lib/phone";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const extrasSchema = z
  .array(z.object({ extra_id: z.uuid(), quantity: z.number().int().min(1).max(10) }))
  .max(20)
  .refine((list) => new Set(list.map((e) => e.extra_id)).size === list.length);

/** What the live quote needs (sent by the booking form on every change). */
export const quoteInputSchema = z.object({
  vehicleId: z.uuid(),
  from: day,
  fromTime: time,
  to: day,
  toTime: time,
  pickupId: z.uuid(),
  returnId: z.uuid(),
  extras: extrasSchema,
});
export type QuoteInput = z.infer<typeof quoteInputSchema>;

const isoDateInPast = (min: number, max: number) =>
  day.refine((v) => {
    const age = (Date.now() - new Date(`${v}T00:00:00Z`).getTime()) / (365.25 * 86_400_000);
    return age >= min && age <= max;
  });

/** Full request form. Business rules (age, notice, availability…) are enforced again by the database. */
export const requestSchema = z.object({
  vehicle_id: z.uuid(),
  from: day,
  from_time: time,
  to: day,
  to_time: time,
  pickup_location_id: z.uuid(),
  return_location_id: z.uuid(),
  extras: z.preprocess((v) => {
    if (typeof v !== "string" || v === "") return [];
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  }, extrasSchema),
  full_name: requiredText(120).refine((v) => v.length >= 3 && /\p{L}/u.test(v)),
  phone: z.string().transform((v, ctx) => {
    const phone = normalizePhone(v);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "invalid" });
      return z.NEVER;
    }
    return phone;
  }),
  email: z.preprocess((v) => (v === "" ? undefined : v), z.email().max(254).optional()),
  date_of_birth: isoDateInPast(18, 100),
  license_issued_on: z.preprocess((v) => (v === "" ? undefined : v), isoDateInPast(0, 80).optional()),
  nationality: optionalText(60),
  flight_number: z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/\s/g, "").toUpperCase() || undefined : v),
    z.string().regex(/^[A-Z0-9]{2,3}\d{1,5}[A-Z]?$/).optional(),
  ),
  message: optionalText(1000),
  consent: checkbox.refine((v) => v === true),
});
export type RequestInput = z.infer<typeof requestSchema>;

export const lookupSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(CRP-)?[2-9A-HJKMNP-Z]{6}$/)
    .transform((v) => (v.startsWith("CRP-") ? v : `CRP-${v}`)),
  phone: z.string().transform((v, ctx) => normalizePhone(v) ?? (ctx.addIssue({ code: "custom", message: "invalid" }), z.NEVER)),
});
