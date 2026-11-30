import { describe, expect, it } from "vitest";
import { vehicleSchema } from "./schemas";

const valid = {
  category_id: "3f2b8a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b",
  brand: "Dacia",
  model: "Sandero",
  year: "2024",
  plate_number: "12345-أ-1",
  vin: "",
  color: "Blanc",
  transmission: "manual",
  fuel_type: "diesel",
  seats: "5",
  doors: "5",
  luggage: "2",
  mileage_km: "18500",
  base_daily_rate_mad: "250",
  deposit_mad: "4000",
  min_driver_age: "21",
  min_license_years: "2",
  description_fr: "Citadine économique.",
  description_ar: "",
  description_en: "",
  features: ["ac", "bluetooth"],
  status: "active",
  is_published: "on",
};

describe("vehicleSchema", () => {
  it("accepts a complete form", () => {
    const r = vehicleSchema.parse(valid);
    expect(r.year).toBe(2024);
    expect(r.is_published).toBe(true);
    expect(r.is_featured).toBe(false);
    expect(r.vin).toBeUndefined();
  });

  it("rejects unknown features and zero prices", () => {
    expect(vehicleSchema.safeParse({ ...valid, features: ["ac", "jacuzzi"] }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...valid, base_daily_rate_mad: "0" }).success).toBe(false);
  });

  it("requires the French description", () => {
    expect(vehicleSchema.safeParse({ ...valid, description_fr: " " }).success).toBe(false);
  });
});
