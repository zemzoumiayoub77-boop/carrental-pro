import { describe, expect, it } from "vitest";
import { interpretSiteverify, isTestKey } from "./turnstile";

const real = { action: "booking" as const, hostname: "hidaya.example", testKey: false };

describe("isTestKey", () => {
  it("recognises Cloudflare's dummy keys only", () => {
    expect(isTestKey("1x00000000000000000000AA")).toBe(true);
    expect(isTestKey("1x0000000000000000000000000000000AA")).toBe(true);
    expect(isTestKey("3x0000000000000000000000000000000AA")).toBe(true);
    expect(isTestKey("0x4AAAAAAABkMYinukE8nzY")).toBe(false);
    expect(isTestKey(undefined)).toBe(false);
  });
});

describe("interpretSiteverify", () => {
  it("accepts a valid token for the right form and site", () => {
    expect(interpretSiteverify({ success: true, action: "booking", hostname: "hidaya.example" }, real)).toEqual({ ok: true });
  });

  it("refuses a valid token issued for another form or another site", () => {
    expect(interpretSiteverify({ success: true, action: "login", hostname: "hidaya.example" }, real)).toEqual({ ok: false, reason: "invalid" });
    expect(interpretSiteverify({ success: true, action: "booking", hostname: "evil.example" }, real)).toEqual({ ok: false, reason: "invalid" });
  });

  it("skips action/hostname checks with dummy keys", () => {
    expect(interpretSiteverify({ success: true, action: "", hostname: "example.com" }, { ...real, testKey: true })).toEqual({ ok: true });
  });

  it("maps Cloudflare error codes", () => {
    const r = (codes: string[]) => interpretSiteverify({ success: false, "error-codes": codes }, real);
    expect(r(["timeout-or-duplicate"])).toEqual({ ok: false, reason: "expired" });
    expect(r(["invalid-input-response"])).toEqual({ ok: false, reason: "invalid" });
    expect(r(["missing-input-response"])).toEqual({ ok: false, reason: "missing" });
    expect(r(["invalid-input-secret"])).toEqual({ ok: false, reason: "misconfigured" });
    expect(r(["internal-error"])).toEqual({ ok: false, reason: "network" });
    expect(r([])).toEqual({ ok: false, reason: "invalid" });
  });
});
