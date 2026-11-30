import { describe, expect, it } from "vitest";
import { z } from "zod";
import { checkbox, fieldErrorsFrom, formDataToObject, i18nFields, money, optionalText, pickI18n, stringList } from "./form";

describe("form helpers", () => {
  it("collects repeated keys as arrays", () => {
    const fd = new FormData();
    fd.append("features", "ac");
    fd.append("features", "gps");
    fd.append("brand", "Dacia");
    expect(formDataToObject(fd)).toEqual({ features: ["ac", "gps"], brand: "Dacia" });
  });

  it("parses checkboxes, money and optional text", () => {
    const schema = z.object({ published: checkbox, price: money, color: optionalText(), features: stringList });
    expect(schema.parse({ published: "on", price: "250.50", color: "  ", features: "ac" })).toEqual({
      published: true,
      price: 250.5,
      color: undefined,
      features: ["ac"],
    });
    expect(schema.parse({ price: "0" }).published).toBe(false);
    expect(schema.safeParse({ price: "-1" }).success).toBe(false);
  });

  it("requires French for translated fields and omits empty languages", () => {
    const schema = z.object(i18nFields("name"));
    expect(schema.safeParse({ name_fr: "", name_ar: "x" }).success).toBe(false);
    const parsed = schema.parse({ name_fr: "Économique", name_ar: "", name_en: "Economy" });
    expect(pickI18n(parsed, "name")).toEqual({ fr: "Économique", en: "Economy" });
  });

  it("maps zod issues to field messages", () => {
    const schema = z.object({ brand: z.string().trim().min(1), year: z.coerce.number().int().min(1990) });
    const r = schema.safeParse({ brand: "", year: "1800" });
    expect(r.success).toBe(false);
    expect(fieldErrorsFrom(r.error!, { required: "REQ", invalid: "BAD" })).toEqual({ brand: "REQ", year: "BAD" });
  });
});
