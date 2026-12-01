import { describe, expect, it } from "vitest";
import { isNear } from "./components/gallery";

describe("gallery isNear", () => {
  it("keeps only the current photo and its neighbours, wrapping around", () => {
    const shown = (current: number, total: number) => [...Array(total).keys()].filter((i) => isNear(i, current, total));
    expect(shown(0, 6)).toEqual([0, 1, 5]);
    expect(shown(3, 6)).toEqual([2, 3, 4]);
    expect(shown(5, 6)).toEqual([0, 4, 5]);
    expect(shown(0, 1)).toEqual([0]);
  });
});
