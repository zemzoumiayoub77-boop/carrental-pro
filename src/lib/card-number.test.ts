import { describe, expect, it } from "vitest";
import { containsCardNumber } from "./card-number";

describe("containsCardNumber", () => {
  it("finds card numbers in any common format", () => {
    expect(containsCardNumber("4111111111111111")).toBe(true);
    expect(containsCardNumber("Carte 4111 1111 1111 1111 exp 12/28")).toBe(true);
    expect(containsCardNumber("5500-0000-0000-0004")).toBe(true);
    expect(containsCardNumber("amex 3782 822463 10005")).toBe(true);
  });

  it("ignores phone numbers, dates, references and long bank account numbers", () => {
    expect(containsCardNumber("+212 6 61 23 45 01")).toBe(false);
    expect(containsCardNumber("Virement du 2026-11-30, réf. VIR-2026-118")).toBe(false);
    expect(containsCardNumber("RIB 011 780 0000123456789012 34")).toBe(false);
    expect(containsCardNumber("4111111111111112")).toBe(false); // fails Luhn
    expect(containsCardNumber(null)).toBe(false);
  });
});
