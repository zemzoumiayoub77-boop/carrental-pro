import { z } from "zod";
import { checkbox, i18nFields, intRange, money, optionalText, requiredText } from "@/lib/form";
import { EXTRA_PRICING, LOCATION_TYPES } from "../constants";

export const categorySchema = z.object({
  ...i18nFields("name", { max: 60 }),
  sort_order: intRange(0, 999),
});

export const locationSchema = z.object({
  ...i18nFields("name", { max: 120 }),
  ...i18nFields("address", { required: false, max: 300 }),
  type: z.enum(LOCATION_TYPES),
  city: requiredText(80),
  pickup_fee_mad: money,
  return_fee_mad: money,
  is_active: checkbox,
  sort_order: intRange(0, 999),
});

export const extraSchema = z.object({
  ...i18nFields("name", { max: 80 }),
  ...i18nFields("description", { required: false, max: 300 }),
  price_mad: money,
  pricing: z.enum(EXTRA_PRICING),
  max_quantity: intRange(1, 10),
  is_active: checkbox,
  sort_order: intRange(0, 999),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const seasonSchema = z
  .object({
    name: requiredText(80),
    target: z.enum(["category", "vehicle"]),
    category_id: optionalText(36),
    vehicle_id: optionalText(36),
    starts_on: isoDate,
    ends_on: isoDate,
    mode: z.enum(["percent", "fixed"]),
    adjustment_percent: optionalText(10),
    daily_rate_mad: optionalText(12),
    min_days: intRange(1, 60),
  })
  .superRefine((v, ctx) => {
    if (v.ends_on < v.starts_on) ctx.addIssue({ code: "custom", path: ["ends_on"], message: "end_before_start" });
    const id = v.target === "category" ? v.category_id : v.vehicle_id;
    if (!id || !z.uuid().safeParse(id).success) {
      ctx.addIssue({ code: "custom", path: [v.target === "category" ? "category_id" : "vehicle_id"], message: "required" });
    }
    if (v.mode === "percent") {
      const n = Number(v.adjustment_percent);
      if (!v.adjustment_percent || !Number.isFinite(n) || n === 0 || n < -90 || n > 300) {
        ctx.addIssue({ code: "custom", path: ["adjustment_percent"], message: "invalid" });
      }
    } else {
      const n = Number(v.daily_rate_mad);
      if (!v.daily_rate_mad || !Number.isFinite(n) || n <= 0 || n > 1_000_000) {
        ctx.addIssue({ code: "custom", path: ["daily_rate_mad"], message: "invalid" });
      }
    }
  });

export const discountSchema = z.object({
  min_days: intRange(2, 365),
  percent: z.coerce.number().min(1).max(90),
});

/** Inclusive end date in the form → half-open Postgres daterange. */
export function toDateRange(startsOn: string, endsOn: string): string {
  const end = new Date(`${endsOn}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return `[${startsOn},${end.toISOString().slice(0, 10)})`;
}

/** Postgres daterange "[2026-07-01,2026-09-01)" → { from, to (inclusive) }. */
export function fromDateRange(range: string): { from: string; to: string } | null {
  const m = range.match(/^\[(\d{4}-\d{2}-\d{2}),(\d{4}-\d{2}-\d{2})\)$/);
  if (!m) return null;
  const end = new Date(`${m[2]}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() - 1);
  return { from: m[1], to: end.toISOString().slice(0, 10) };
}

export function slugify(value: string, separator = "-"): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separator)
    .replace(new RegExp(`^\\${separator}+|\\${separator}+$`, "g"), "");
}
