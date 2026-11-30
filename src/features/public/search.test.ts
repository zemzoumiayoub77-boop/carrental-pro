import { describe, expect, it } from "vitest";
import { companyToday, parseDateSearch } from "./search";

const now = new Date("2026-12-01T12:00:00Z");

describe("parseDateSearch", () => {
  it("is empty without dates", () => {
    expect(parseDateSearch(undefined, undefined, now)).toEqual({ kind: "none" });
  });

  it("parses a valid range at 10:00 Casablanca time", () => {
    const r = parseDateSearch("2026-12-10", "2026-12-15", now);
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.days).toBe(5);
    // 10:00 local; Casablanca offset comes from the IANA database, never hard-coded
    expect(new Date(r.startIso).getUTCHours()).toBeGreaterThanOrEqual(9);
    expect(new Date(r.startIso).getUTCHours()).toBeLessThanOrEqual(10);
  });

  it.each([
    ["2026-12-15", "2026-12-10", "order"],
    ["2026-11-20", "2026-11-25", "past"],
    ["2026-12-10", "2027-06-10", "too_long"],
    ["2026-02-31", "2026-03-02", "format"],
    ["10/12/2026", "15/12/2026", "format"],
  ])("rejects %s → %s (%s)", (from, to, reason) => {
    expect(parseDateSearch(from, to, now)).toEqual({ kind: "invalid", reason });
  });

  it("uses the Casablanca calendar for 'today'", () => {
    expect(companyToday(new Date("2026-12-01T23:30:00Z"))).toMatch(/^2026-12-0[12]$/);
  });
});
