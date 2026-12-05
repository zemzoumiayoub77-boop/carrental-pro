import { describe, expect, it } from "vitest";
import { daysBetween, estimateRental, shortDay } from "./whatsapp-quote";

const base = { today: "2026-12-05", dailyRate: 350, longRental: null, discounts: [] };

describe("WhatsApp booking estimate", () => {
  it("counts days and the total", () => {
    expect(daysBetween("2026-12-12", "2026-12-15")).toBe(3);
    expect(estimateRental({ ...base, from: "2026-12-12", to: "2026-12-15" })).toEqual({ ok: true, days: 3, dailyRate: 350, total: 1050 });
  });

  it("formats dates as JJ/MM", () => {
    expect(shortDay("2026-12-02")).toBe("02/12");
  });

  it("refuses past, reversed and too long periods", () => {
    expect(estimateRental({ ...base, from: "2026-12-01", to: "2026-12-03" }).ok).toBe(false);
    expect(estimateRental({ ...base, from: "2026-12-10", to: "2026-12-10" }).ok).toBe(false);
    expect(estimateRental({ ...base, from: "2026-12-10", to: "2027-06-10" }).ok).toBe(false);
  });

  it("uses the vehicle's long-rental price, else the duration discount", () => {
    const long = { minDays: 7, dailyRate: 300 };
    expect(estimateRental({ ...base, longRental: long, from: "2026-12-10", to: "2026-12-17" })).toMatchObject({ days: 7, total: 2100 });
    expect(
      estimateRental({ ...base, discounts: [{ minDays: 7, percent: 10 }], from: "2026-12-10", to: "2026-12-17" }),
    ).toMatchObject({ total: 2205 });
  });
});
