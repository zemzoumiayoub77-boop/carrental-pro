import { z } from "zod";
import { checkbox, i18nFields, intRange, money, optionalText, requiredText, stringList } from "@/lib/form";
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_FEATURES, VEHICLE_STATUSES } from "../constants";

const thisYear = new Date().getFullYear();

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
/** Optional whole number (empty → null). */
const optionalInt = (min: number, max: number) => z.preprocess(blank, z.coerce.number().int().min(min).max(max).optional());
/** Optional YYYY-MM-DD (empty → null). */
const optionalDay = z.preprocess(
  blank,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => d >= "2000-01-01" && d <= "2100-12-31")
    .optional(),
);

export const vehicleSchema = z.object({
  category_id: z.uuid(),
  brand: requiredText(60),
  model: requiredText(80),
  year: intRange(1990, thisYear + 1),
  plate_number: requiredText(20),
  vin: optionalText(17),
  color: optionalText(40),
  transmission: z.enum(TRANSMISSIONS),
  fuel_type: z.enum(FUEL_TYPES),
  seats: intRange(1, 20),
  doors: intRange(2, 6),
  luggage: intRange(0, 15),
  mileage_km: intRange(0, 2_000_000),
  base_daily_rate_mad: money.refine((v) => v > 0),
  deposit_mad: money,
  min_driver_age: intRange(18, 99),
  min_license_years: intRange(0, 50),
  ...i18nFields("description"),
  features: stringList.pipe(z.array(z.enum(VEHICLE_FEATURES))),
  status: z.enum(VEHICLE_STATUSES),
  is_published: checkbox,
  is_featured: checkbox,
  included_km_per_day: optionalInt(1, 5000),
  long_rental_min_days: optionalInt(2, 365),
  long_rental_daily_rate_mad: z.preprocess(blank, money.refine((v) => v > 0).optional()),
  insurance_expires_on: optionalDay,
  inspection_due_on: optionalDay,
  vignette_expires_on: optionalDay,
  registration_expires_on: optionalDay,
  oil_change_due_on: optionalDay,
  oil_change_due_km: optionalInt(0, 2_000_000),
}).superRefine((d, ctx) => {
  // Long-rental price: both fields or none.
  if ((d.long_rental_min_days == null) !== (d.long_rental_daily_rate_mad == null)) {
    ctx.addIssue({
      code: "custom",
      path: [d.long_rental_min_days == null ? "long_rental_min_days" : "long_rental_daily_rate_mad"],
      message: "pair",
    });
  }
});

export type VehicleInput = z.infer<typeof vehicleSchema>;

export const uuidSchema = z.uuid();
