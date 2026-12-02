import { z } from "zod";
import { checkbox } from "@/lib/form";

/** Same rule as the database constraint reviews_no_links (spam). */
export const LINK_PATTERN = /(https?:\/\/|www\.|\.(com|net|org|ma|fr|ru|io|xyz)(\/|\s|$))/i;

const noLinks = (s: string) => !LINK_PATTERN.test(s);

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;

/** Review tokens: 43 URL-safe characters (32 random bytes). */
export const reviewTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/);

export const submitReviewSchema = z.object({
  token: reviewTokenSchema,
  rating: z.coerce.number().int().min(1).max(5),
  display_name: z.string().trim().min(2).max(60).refine(noLinks, "links"),
  city: z
    .string()
    .trim()
    .max(60)
    .refine((s) => s === "" || s.length >= 2)
    .refine(noLinks, "links")
    .optional()
    .transform((s) => (s ? s : undefined)),
  comment: z.string().trim().min(10).max(1000).refine(noLinks, "links"),
  show_vehicle: checkbox,
});

export const moderateSchema = z.object({
  id: z.uuid(),
  status: z.enum(["approved", "rejected"]),
  reason: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((s) => (s && s.length >= 3 ? s : undefined)),
});

export const reviewIdSchema = z.object({ id: z.uuid() });
export const reservationIdSchema = z.object({ reservation_id: z.uuid() });

export const reviewFiltersSchema = z.object({
  status: z.enum([...REVIEW_STATUSES, "all"]).catch("pending"),
  rating: z.coerce.number().int().min(1).max(5).optional().catch(undefined),
});
