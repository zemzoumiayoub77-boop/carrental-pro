import { describe, expect, it } from "vitest";
import { diffRows, formatValue, rowLabel } from "./diff";

describe("diffRows", () => {
  it("lists only changed business fields", () => {
    expect(
      diffRows(
        { id: "1", status: "pending", total_mad: 950, updated_at: "a", note: null },
        { id: "1", status: "confirmed", total_mad: 950, updated_at: "b", note: "ok" },
      ),
    ).toEqual([
      { field: "note", before: "—", after: "ok" },
      { field: "status", before: "pending", after: "confirmed" },
    ]);
  });

  it("handles creations and deletions", () => {
    expect(diffRows(null, { kind: "rental" })).toEqual([{ field: "kind", before: "—", after: "rental" }]);
    expect(diffRows({ kind: "rental" }, null)).toEqual([{ field: "kind", before: "rental", after: "—" }]);
  });
});

describe("formatValue / rowLabel", () => {
  it("shortens long values and finds a readable label", () => {
    expect(formatValue("x".repeat(200)).length).toBe(121);
    expect(formatValue({ fr: "Agence" })).toBe('{"fr":"Agence"}');
    expect(rowLabel({ reference: "CRP-ABC123" })).toBe("CRP-ABC123");
    expect(rowLabel({ name: { fr: "Aéroport" } })).toBe("Aéroport");
    expect(rowLabel({ other: 1 })).toBeNull();
  });
});
