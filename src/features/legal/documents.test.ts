import { describe, expect, it } from "vitest";
import { fillPlaceholders, LEGAL_DOCS, LEGAL_ORDER } from "./documents";
import { LEGAL_VERSIONS } from "./versions";
import { fr } from "./content.fr";
import { en } from "./content.en";
import { ar } from "./content.ar";

describe("legal documents", () => {
  it("have the same structure in French, English and Arabic", () => {
    for (const id of LEGAL_ORDER) {
      const shape = (c: typeof fr) => c[id].sections.map((s) => s.paragraphs.length);
      expect(shape(en), `${id} (en)`).toEqual(shape(fr));
      expect(shape(ar), `${id} (ar)`).toEqual(shape(fr));
    }
  });

  it("use only known placeholders", () => {
    const known = new Set(["company", "address", "city", "email", "phone", "whatsapp"]);
    for (const content of [fr, en, ar]) {
      const text = JSON.stringify(content);
      for (const [, key] of text.matchAll(/\{(\w+)\}/g)) expect(known.has(key), key).toBe(true);
    }
  });

  it("are all marked as drafts with their current version last in history", () => {
    for (const id of LEGAL_ORDER) {
      const d = LEGAL_DOCS[id];
      expect(d.status).toBe("draft");
      expect(d.history.at(-1)?.version).toBe(d.version);
      expect(Object.values(LEGAL_VERSIONS)).toContain(d.version);
    }
  });

  it("fills placeholders and leaves unknown ones visible", () => {
    expect(fillPlaceholders("{company} — {email} — {x}", { company: "Hidaya", email: "a@b.ma" })).toBe("Hidaya — a@b.ma — {x}");
  });
});
