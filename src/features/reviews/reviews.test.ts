import { describe, expect, it } from "vitest";
import { LINK_PATTERN, moderateSchema, reviewFiltersSchema, reviewTokenSchema, submitReviewSchema } from "./schemas";

const token = "Abc_def-0123456789abcdefghijklmnopqrstuvwxy";
const base = { token, rating: "5", display_name: "Nadia B.", comment: "Voiture propre, accueil parfait." };

describe("review form", () => {
  it("accepts a normal review and trims the optional city", () => {
    const r = submitReviewSchema.parse({ ...base, city: "  ", show_vehicle: "on" });
    expect(r.rating).toBe(5);
    expect(r.city).toBeUndefined();
    expect(r.show_vehicle).toBe(true);
  });

  it("refuses links anywhere (spam), like the database constraint", () => {
    for (const comment of ["Voir https://x.y", "Allez sur www.promo.ma", "mon site promo.com/offre"]) {
      expect(submitReviewSchema.safeParse({ ...base, comment }).success).toBe(false);
    }
    expect(submitReviewSchema.safeParse({ ...base, display_name: "best.ru" }).success).toBe(false);
    expect(LINK_PATTERN.test("Très bien, merci. Je recommande")).toBe(false);
  });

  it("checks rating range and comment length", () => {
    expect(submitReviewSchema.safeParse({ ...base, rating: "0" }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ ...base, rating: "6" }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ ...base, comment: "Dix lettres" }).success).toBe(true);
    expect(submitReviewSchema.safeParse({ ...base, comment: "Court" }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ ...base, comment: "x".repeat(1001) }).success).toBe(false);
  });

  it("only accepts URL-safe tokens", () => {
    expect(reviewTokenSchema.safeParse(token).success).toBe(true);
    expect(reviewTokenSchema.safeParse("short").success).toBe(false);
    expect(reviewTokenSchema.safeParse("../../admin/secret-path-xxxxxxxxxxxxxxx").success).toBe(false);
  });
});

describe("moderation", () => {
  it("only approves or rejects; a too-short reason is dropped", () => {
    expect(moderateSchema.safeParse({ id: crypto.randomUUID(), status: "pending" }).success).toBe(false);
    const r = moderateSchema.parse({ id: crypto.randomUUID(), status: "rejected", reason: "x" });
    expect(r.reason).toBeUndefined();
  });

  it("defaults the list to pending reviews and ignores bad filters", () => {
    expect(reviewFiltersSchema.parse({})).toEqual({ status: "pending", rating: undefined });
    expect(reviewFiltersSchema.parse({ status: "hack", rating: "9" })).toEqual({ status: "pending", rating: undefined });
    expect(reviewFiltersSchema.parse({ status: "approved", rating: "4" })).toEqual({ status: "approved", rating: 4 });
  });
});
