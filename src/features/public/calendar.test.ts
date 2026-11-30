import { describe, expect, it } from "vitest";
import { buildMonths } from "./calendar";

const now = new Date("2026-12-10T12:00:00Z");

describe("buildMonths", () => {
  it("builds Monday-first grids for the current and next month", () => {
    const [dec, jan] = buildMonths([], now);
    expect([dec.year, dec.month, jan.year, jan.month]).toEqual([2026, 11, 2027, 0]);
    // 1 December 2026 is a Tuesday → one padding cell
    expect(dec.days[0]).toBeNull();
    expect(dec.days[1]?.day).toBe(1);
    expect(dec.days.filter(Boolean)).toHaveLength(31);
  });

  it("marks past, busy and free days", () => {
    const [dec] = buildMonths([{ starts_at: "2026-12-15T09:00:00Z", ends_at: "2026-12-17T11:00:00Z" }], now);
    const state = (d: number) => dec.days.find((x) => x?.day === d)?.state;
    expect(state(9)).toBe("past");
    expect(state(10)).toBe("free");
    expect(state(14)).toBe("free");
    expect([state(15), state(16), state(17)]).toEqual(["busy", "busy", "busy"]);
    expect(state(18)).toBe("free");
  });
});
