import { describe, expect, it } from "vitest";
import { toUserFacingError } from "./errors";

describe("toUserFacingError", () => {
  it("maps a double booking (exclusion violation)", () => {
    expect(toUserFacingError({ code: "23P01", message: "conflicting key value" })).toEqual({ key: "errors.exclusion" });
  });

  it("maps business codes with their parameter", () => {
    expect(toUserFacingError({ code: "P0001", message: "driver_too_young", details: "25" })).toEqual({
      key: "errors.driver_too_young",
      values: { value: "25" },
    });
  });

  it("never leaks unknown database messages", () => {
    expect(toUserFacingError({ code: "P0001", message: "relation secret does not exist" })).toEqual({
      key: "errors.generic",
    });
    expect(toUserFacingError({ code: "XX000", message: "internal" })).toEqual({ key: "errors.generic" });
  });

  it("uses context-specific overrides", () => {
    expect(toUserFacingError({ code: "23P01" }, { "23P01": "fleet.pricing.seasonOverlap" })).toEqual({
      key: "fleet.pricing.seasonOverlap",
    });
    expect(toUserFacingError({ code: "23505" })).toEqual({ key: "errors.duplicate" });
  });

  it("maps permission errors", () => {
    expect(toUserFacingError({ code: "42501" })).toEqual({ key: "errors.forbidden" });
  });
});
