import { describe, expect, it } from "vitest";
import { isValidVehicleImagePath } from "./storage";

const vid = "3f2b8a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const img = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

describe("isValidVehicleImagePath", () => {
  it("accepts generated paths", () => {
    expect(isValidVehicleImagePath(`vehicles/${vid}/${img}.webp`, vid)).toBe(true);
  });

  it.each([
    `vehicles/${img}/${img}.webp`, // another vehicle's folder
    `vehicles/${vid}/../secret.webp`,
    `vehicles/${vid}/${img}.php`,
    `customer-documents/${vid}/${img}.webp`,
    `vehicles/${vid}/${img}.webp/x`,
  ])("rejects %s", (path) => {
    expect(isValidVehicleImagePath(path, vid)).toBe(false);
  });
});
