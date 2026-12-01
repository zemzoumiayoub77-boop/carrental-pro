import { describe, expect, it } from "vitest";
import { companyInstant } from "@/lib/datetime";
import { calendarRange, eventColumns } from "./calendar-range";

describe("calendarRange", () => {
  it("builds a full month and its neighbours", () => {
    const r = calendarRange("month", "2027-02-14");
    expect(r.days[0]).toBe("2027-02-01");
    expect(r.days).toHaveLength(28);
    expect(r.prev).toBe("2027-01-01");
    expect(r.next).toBe("2027-03-01");
  });

  it("builds a Monday-first week", () => {
    const r = calendarRange("week", "2026-12-03"); // Thursday
    expect(r.days[0]).toBe("2026-11-30");
    expect(r.days.at(-1)).toBe("2026-12-06");
  });
});

describe("eventColumns", () => {
  const { days } = calendarRange("week", "2026-12-03");
  const at = (d: string, t = "10:00") => companyInstant(d, t)!;

  it("places an event inside the week", () => {
    expect(eventColumns(days, at("2026-12-01"), at("2026-12-03"))).toMatchObject({ start: 2, end: 5 });
  });

  it("clips events that overflow the visible range", () => {
    expect(eventColumns(days, at("2026-11-20"), at("2026-12-01"))).toMatchObject({ start: 1, end: 3, clippedStart: true });
  });

  it("ignores events outside the range", () => {
    expect(eventColumns(days, at("2026-12-10"), at("2026-12-12"))).toBeNull();
  });
});
