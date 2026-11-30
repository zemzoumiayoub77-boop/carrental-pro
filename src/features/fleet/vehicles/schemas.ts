import { z } from "zod";
import { checkbox, i18nFields, intRange, money, optionalText, requiredText, stringList } from "@/lib/form";
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_FEATURES, VEHICLE_STATUSES } from "../constants";

const thisYear = new Date().getFullYear();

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
});

export type VehicleInput = z.infer<typeof vehicleSchema>;

export const uuidSchema = z.uuid();
