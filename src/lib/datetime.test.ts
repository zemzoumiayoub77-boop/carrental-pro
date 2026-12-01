import { describe, expect, it } from "vitest";
import { companyInstant, TIME_SLOTS } from "./datetime";

describe("companyInstant", () => {
  it("converts Casablanca local time to UTC using the IANA database", () => {
    // Morocco's offset changes by decree (the 2026 tz data already differs from
    // earlier years), so assert the round trip, never a hard-coded offset.
    for (const day of ["2027-01-10", "2027-07-10"]) {
      const iso = companyInstant(day, "10:30");
      expect(iso).not.toBeNull();
      const local = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Casablanca",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(iso!));
      expect(local).toBe(`${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}, 10:30`);
    }
  });

  it.each([
    ["2027-02-30", "10:00"],
    ["2027-07-10", "25:00"],
    ["10/07/2027", "10:00"],
    ["2027-07-10", "9h"],
  ])("rejects %s %s", (day, time) => {
    expect(companyInstant(day, time)).toBeNull();
  });

  it("offers half-hour slots from 07:00 to 22:00", () => {
    expect(TIME_SLOTS[0]).toBe("07:00");
    expect(TIME_SLOTS.at(-1)).toBe("22:00");
    expect(TIME_SLOTS).toContain("10:30");
  });
});

describe("companyParts", () => {
  it("round-trips with companyInstant", async () => {
    const { companyParts } = await import("./datetime");
    const iso = companyInstant("2027-03-15", "14:30")!;
    expect(companyParts(iso)).toEqual({ date: "2027-03-15", time: "14:30" });
  });
});
