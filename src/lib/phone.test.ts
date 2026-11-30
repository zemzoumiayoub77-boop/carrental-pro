import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "./phone";

describe("normalizePhone", () => {
  it.each([
    ["0661123456", "+212661123456"],
    ["06 61 12 34 56", "+212661123456"],
    ["06.61.12.34.56", "+212661123456"],
    ["+212 6 61 12 34 56", "+212661123456"],
    ["+212 (0)6 61 12 34 56", "+212661123456"],
    ["00212661123456", "+212661123456"],
    ["0522123456", "+212522123456"],
    ["+33 6 12 34 56 78", "+33612345678"],
    ["0033612345678", "+33612345678"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "123", "0661", "+0661123456", "abc", "06611234567890123"])("rejects %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });

  it("formats Moroccan numbers for display", () => {
    expect(formatPhone("+212661123456")).toBe("+212 6 61 12 34 56");
    expect(formatPhone("+33612345678")).toBe("+33612345678");
  });
});
