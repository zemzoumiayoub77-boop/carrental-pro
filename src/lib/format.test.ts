import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, formatPlate, localized, whatsappLink } from "./format";

describe("format", () => {
  it("uses Western digits in Arabic", () => {
    expect(formatMoney(1250, "ar")).toMatch(/1[,.٬  ]?250/);
    expect(formatMoney(1250, "ar")).not.toMatch(/[٠-٩]/);
  });

  it("shows amounts in DH (Moroccan usage)", () => {
    expect(formatMoney(1050, "fr").replace(/\s/g, " ")).toBe("1 050 DH");
    expect(formatMoney(1050, "en")).toBe("1,050 DH");
    expect(formatMoney(99.5, "fr").replace(/\s/g, " ")).toBe("99,50 DH");
    expect(formatMoney(1050, "ar")).toContain("درهم");
  });

  it("shows dates in Africa/Casablanca time", () => {
    // 23:30 UTC on 1 July is already 2 July in Casablanca (UTC+1 in summer).
    // Never hard-code Morocco's offset: it changes (Ramadan, government
    // decisions) and the IANA database in the runtime is the source of truth.
    expect(formatDate("2026-07-01T23:30:00Z", "en", { day: "numeric", month: "numeric" })).toBe("02/07");
  });

  it("falls back to French for missing translations", () => {
    expect(localized({ fr: "Bonjour" }, "ar")).toBe("Bonjour");
    expect(localized({ fr: "Bonjour", ar: "مرحبا" }, "ar")).toBe("مرحبا");
  });

  it("keeps Moroccan plates in written order", () => {
    expect(formatPlate("12345-ب-1")).toBe("12345-ب‎-1");
    expect(formatPlate("AB-123")).toBe("AB-123");
  });

  it("builds wa.me links from E.164 numbers", () => {
    expect(whatsappLink("+212661123456", "Salut à tous")).toBe(
      "https://wa.me/212661123456?text=Salut%20%C3%A0%20tous",
    );
  });
});
