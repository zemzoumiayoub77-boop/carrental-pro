import { describe, expect, it } from "vitest";
import { parseAdminPath, safeAdminPath } from "./redirect";

describe("safeAdminPath", () => {
  it("accepts same-site admin paths", () => {
    expect(safeAdminPath("/ar/admin/reservations", "fr")).toBe("/ar/admin/reservations");
  });

  it.each([
    "https://evil.example/fr/admin",
    "//evil.example",
    "/fr/admin//evil.example",
    "/fr/admin/../../x",
    "/fr/vehicles",
    "javascript:alert(1)",
    null,
  ])("rejects %s", (next) => {
    expect(safeAdminPath(next, "fr")).toBe("/fr/admin");
  });
});

describe("parseAdminPath", () => {
  it("parses locale and page", () => {
    expect(parseAdminPath("/en/admin/account/security")).toEqual({ locale: "en", page: "account/security" });
    expect(parseAdminPath("/fr/admin")).toEqual({ locale: "fr", page: "" });
    expect(parseAdminPath("/fr/fleet")).toBeNull();
  });
});
