import { describe, expect, it } from "vitest";
import writeXlsxFile from "write-excel-file/node";
import fr from "@/messages/fr.json";
import ar from "@/messages/ar.json";
import { createTranslator } from "@/i18n/translator";
import { expenseSchema, resolvePeriod } from "./schemas";
import { buildReportWorkbook } from "./workbook";
import type { FinancialReport } from "./queries";

describe("resolvePeriod", () => {
  it("defaults to the current month up to today", () => {
    expect(resolvePeriod({}, "2026-12-14")).toEqual({ from: "2026-12-01", to: "2026-12-14" });
  });
  it("swaps reversed dates", () => {
    expect(resolvePeriod({ from: "2026-12-31", to: "2026-01-01" }, "2026-12-14")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
  it("caps the period at ten years", () => {
    expect(resolvePeriod({ from: "1990-01-01", to: "2026-06-30" }, "2026-12-14").from).toBe("2016-06-30");
  });
});

describe("expenseSchema", () => {
  const base = { spent_on: "2026-12-01", category: "fuel", amount_mad: "350.5", method: "cash", description: "Plein" };
  it("accepts an expense without vehicle", () => {
    const r = expenseSchema.safeParse({ ...base, vehicle_id: "" });
    expect(r.success && r.data.vehicle_id).toBe(undefined);
  });
  it("refuses a zero amount, an unknown category and a one-letter description", () => {
    expect(expenseSchema.safeParse({ ...base, amount_mad: "0" }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...base, category: "party" }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...base, description: "x" }).success).toBe(false);
  });
});

const report: FinancialReport = {
  from: "2026-11-01",
  to: "2026-12-31",
  revenueMad: 12000,
  expensesMad: 2900,
  profitMad: 9100,
  bookedMad: 15000,
  bookings: 8,
  rentalDays: 31,
  depositsInMad: 8000,
  depositsOutMad: 4000,
  depositsHeldMad: 4000,
  toCollectMad: 750,
  monthly: [
    { month: "2026-11-01", revenueMad: 5000, expensesMad: 400, profitMad: 4600 },
    { month: "2026-12-01", revenueMad: 7000, expensesMad: 2500, profitMad: 4500 },
  ],
  byCategory: [{ category: "insurance", count: 1, amountMad: 2500 }],
  byMethod: { cash: 9000, card: 3000 },
  byVehicle: [{ vehicleId: "v1", label: "Dacia Sandero 2024", plate: "12345-أ-1", rentalDays: 10, revenueMad: 2500, expensesMad: 400, profitMad: 2100 }],
};

describe("buildReportWorkbook", () => {
  it("builds five translated sheets with a total row", () => {
    const sheets = buildReportWorkbook({ t: createTranslator(fr), locale: "fr", report, expenses: [], deposits: [] });
    expect(sheets.map((s) => s.sheet)).toEqual(["Résumé", "Par mois", "Par véhicule", "Dépenses", "Cautions"]);
    const monthly = sheets[1].data;
    expect(monthly.at(-1)?.[1]).toMatchObject({ value: 12000 });
    expect(monthly.at(-1)?.[3]).toMatchObject({ value: 9100 });
    expect(sheets.every((s) => !s.rightToLeft)).toBe(true);
  });

  it("is right-to-left in Arabic and produces a real .xlsx file", async () => {
    const sheets = buildReportWorkbook({ t: createTranslator(ar), locale: "ar", report, expenses: [], deposits: [] });
    expect(sheets.every((s) => s.rightToLeft)).toBe(true);
    const buffer = await writeXlsxFile(sheets).toBuffer();
    // .xlsx files are ZIP archives: "PK" signature
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    expect(buffer.length).toBeGreaterThan(3000);
  });
});
