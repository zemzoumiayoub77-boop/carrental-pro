import { describe, expect, it } from "vitest";
import fr from "@/messages/fr.json";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { createTranslator } from "./translator";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "string" ? [`${prefix}${k}`] : keys(v as object, `${prefix}${k}.`),
  );
}

function placeholders(obj: object): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (o: object, prefix: string) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string") out[`${prefix}${k}`] = (v.match(/\{\w+\}/g) ?? []).sort();
      else walk(v as object, `${prefix}${k}.`);
    }
  };
  walk(obj, "");
  return out;
}

describe("translations", () => {
  const reference = keys(fr).sort();

  it.each([
    ["ar", ar],
    ["en", en],
  ])("%s has exactly the same keys as fr", (_, messages) => {
    expect(keys(messages).sort()).toEqual(reference);
  });

  it.each([
    ["ar", ar],
    ["en", en],
  ])("%s uses the same {placeholders} as fr", (_, messages) => {
    expect(placeholders(messages)).toEqual(placeholders(fr));
  });

  it("has no empty strings", () => {
    for (const messages of [fr, ar, en]) {
      const p = placeholders(messages);
      for (const key of Object.keys(p)) {
        const value = key.split(".").reduce<unknown>((n, part) => (n as Record<string, unknown>)[part], messages);
        expect(String(value).trim().length, key).toBeGreaterThan(0);
      }
    }
  });

  it("interpolates values", () => {
    const t = createTranslator(fr);
    expect(t("admin.dashboard.greeting", { name: "Salma" })).toBe("Bonjour Salma");
  });
});
