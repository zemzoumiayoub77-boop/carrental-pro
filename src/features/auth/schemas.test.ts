import { describe, expect, it } from "vitest";
import { passwordSchema, totpCodeSchema } from "./schemas";

describe("passwordSchema", () => {
  it("accepts a strong password", () => {
    expect(passwordSchema.safeParse({ password: "Casablanca2026", confirm: "Casablanca2026" }).success).toBe(true);
  });

  it.each(["short1A", "alllowercase123", "ALLUPPERCASE123", "NoDigitsHereAtAll"])("rejects %s", (password) => {
    expect(passwordSchema.safeParse({ password, confirm: password }).success).toBe(false);
  });

  it("rejects mismatched confirmation", () => {
    const r = passwordSchema.safeParse({ password: "Casablanca2026", confirm: "Casablanca2027" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirm"]);
  });
});

describe("totpCodeSchema", () => {
  it("only accepts 6 digits", () => {
    expect(totpCodeSchema.safeParse({ code: "123456" }).success).toBe(true);
    expect(totpCodeSchema.safeParse({ code: "12345a" }).success).toBe(false);
    expect(totpCodeSchema.safeParse({ code: "1234567" }).success).toBe(false);
  });
});
