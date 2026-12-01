import { describe, expect, it } from "vitest";
import { parseTstzRange, pgTimestampToIso } from "./pg-range";

describe("pg ranges", () => {
  it("parses Postgres timestamps with short offsets", () => {
    expect(pgTimestampToIso("2026-12-04 10:00:00+00")).toBe("2026-12-04T10:00:00.000Z");
    expect(pgTimestampToIso("2026-12-04 10:00:00.123+01")).toBe("2026-12-04T09:00:00.123Z");
  });

  it("parses quoted tstzrange text", () => {
    expect(parseTstzRange('["2026-12-04 10:00:00+00","2026-12-08 12:00:00+00")')).toEqual({
      start: "2026-12-04T10:00:00.000Z",
      end: "2026-12-08T12:00:00.000Z",
    });
  });

  it("returns null for unbounded or malformed ranges", () => {
    expect(parseTstzRange("empty")).toBeNull();
    expect(parseTstzRange('["2026-12-04 10:00:00+00",)')).toBeNull();
  });
});
