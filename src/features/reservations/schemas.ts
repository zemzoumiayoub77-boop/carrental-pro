import { z } from "zod";
import { optionalText, requiredText } from "@/lib/form";
import { normalizePhone } from "@/lib/phone";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const optionalMoney = z.preprocess(
  (v) => (v === "" || v === undefined ? undefined : v),
  z.coerce.number().min(0).max(1_000_000).optional(),
);

export const TRANSITIONS = ["confirmed", "rejected", "cancelled", "active", "completed", "no_show"] as const;

export const transitionSchema = z.object({
  id: z.uuid(),
  to: z.enum(TRANSITIONS),
  note: optionalText(500),
});

export const rescheduleSchema = z.object({
  id: z.uuid(),
  from: day,
  from_time: time,
  to: day,
  to_time: time,
});

export const notesSchema = z.object({
  id: z.uuid(),
  internal_notes: optionalText(2000),
  flight_number: z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/\s/g, "").toUpperCase() || undefined : v),
    z.string().regex(/^[A-Z0-9]{2,3}\d{1,5}[A-Z]?$/).optional(),
  ),
});

const phone = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) {
    ctx.addIssue({ code: "custom", message: "invalid" });
    return z.NEVER;
  }
  return p;
});

/** Staff booking form (phone, WhatsApp, walk-in). */
export const staffBookingSchema = z
  .object({
    vehicle_id: z.uuid(),
    customer_mode: z.enum(["existing", "new"]),
    customer_id: optionalText(36),
    full_name: optionalText(120),
    phone: z.preprocess((v) => (v === "" ? undefined : v), phone.optional()),
    email: z.preprocess((v) => (v === "" ? undefined : v), z.email().max(254).optional()),
    from: day,
    from_time: time,
    to: day,
    to_time: time,
    pickup_location_id: z.uuid(),
    return_location_id: z.uuid(),
    source: z.enum(["phone", "whatsapp", "walk_in", "admin"]),
    daily_rate_mad: optionalMoney.refine((v) => v === undefined || v > 0),
    discount_mad: optionalMoney,
    internal_notes: optionalText(2000),
    status: z.enum(["pending", "confirmed"]),
  })
  .superRefine((v, ctx) => {
    if (v.customer_mode === "existing" && !z.uuid().safeParse(v.customer_id).success) {
      ctx.addIssue({ code: "custom", path: ["customer_id"], message: "required" });
    }
    if (v.customer_mode === "new") {
      if (!v.full_name || v.full_name.length < 3) ctx.addIssue({ code: "custom", path: ["full_name"], message: "required" });
      if (!v.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "required" });
    }
  });

export const customerSchema = z.object({
  id: z.uuid(),
  full_name: requiredText(120),
  phone,
  email: z.preprocess((v) => (v === "" ? undefined : v), z.email().max(254).optional()),
  whatsapp: z.preprocess((v) => (v === "" ? undefined : v), phone.optional()),
  date_of_birth: z.preprocess((v) => (v === "" ? undefined : v), day.optional()),
  nationality: optionalText(60),
  id_document_type: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["driver_license", "national_id", "passport", "other"]).optional()),
  id_document_number: optionalText(40),
  driver_license_number: optionalText(40),
  license_issued_on: z.preprocess((v) => (v === "" ? undefined : v), day.optional()),
  address: optionalText(300),
  city: optionalText(80),
  notes: optionalText(2000),
});

export const blacklistSchema = z.object({
  id: z.uuid(),
  blacklisted: z.enum(["1", "0"]),
  reason: optionalText(300),
});

export const maintenanceSchema = z
  .object({
    id: optionalText(36),
    vehicle_id: z.uuid(),
    from: day,
    from_time: time,
    to: day,
    to_time: time,
    kind: z.enum(["maintenance", "other"]),
    reason: requiredText(200),
    note: optionalText(1000),
  })
  .refine((v) => `${v.to}T${v.to_time}` > `${v.from}T${v.from_time}`, { path: ["to"], message: "end_before_start" });
