import { describe, expect, it } from "vitest";
import { fromDateRange, seasonSchema, slugify, toDateRange } from "./schemas";

const cat = "3f2b8a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

describe("season dates", () => {
  it("converts an inclusive end date to a half-open range and back", () => {
    expect(toDateRange("2027-07-01", "2027-08-31")).toBe("[2027-07-01,2027-09-01)");
    expect(fromDateRange("[2027-07-01,2027-09-01)")).toEqual({ from: "2027-07-01", to: "2027-08-31" });
    expect(toDateRange("2027-12-20", "2027-12-31")).toBe("[2027-12-20,2028-01-01)");
  });
});

describe("seasonSchema", () => {
  const base = {
    name: "Été",
    target: "category",
    category_id: cat,
    starts_on: "2027-07-01",
    ends_on: "2027-08-31",
    mode: "percent",
    adjustment_percent: "25",
    min_days: "3",
  };

  it("accepts a percentage season for a category", () => {
    expect(seasonSchema.safeParse(base).success).toBe(true);
  });

  it("rejects end before start, missing target and zero adjustment", () => {
    expect(seasonSchema.safeParse({ ...base, ends_on: "2027-06-01" }).success).toBe(false);
    expect(seasonSchema.safeParse({ ...base, category_id: "" }).success).toBe(false);
    expect(seasonSchema.safeParse({ ...base, adjustment_percent: "0" }).success).toBe(false);
  });

  it("requires a positive fixed price in fixed mode", () => {
    expect(seasonSchema.safeParse({ ...base, mode: "fixed", daily_rate_mad: "" }).success).toBe(false);
    expect(seasonSchema.safeParse({ ...base, mode: "fixed", daily_rate_mad: "450" }).success).toBe(true);
  });
});

describe("slugify", () => {
  it("handles French accents", () => {
    expect(slugify("Économique Plus")).toBe("economique-plus");
    expect(slugify("Siège bébé", "_")).toBe("siege_bebe");
  });
});
