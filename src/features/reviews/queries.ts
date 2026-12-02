import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { ReviewStatus } from "@/types/database";

export const REVIEWS_TAG = "reviews";

export type PublicReview = {
  id: string;
  display_name: string;
  city: string | null;
  rating: number;
  comment: string;
  published_at: string;
  vehicle: string | null;
};

export type PublishedReviews = { count: number; average: number | null; items: PublicReview[] };

/**
 * Approved reviews only, with the real average and count (computed by the
 * database). Anonymous role: the review tables themselves are not readable.
 */
export async function getPublishedReviews(limit = 9): Promise<PublishedReviews> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");
  const empty: PublishedReviews = { count: 0, average: null, items: [] };
  if (!isSupabaseConfigured()) return empty;
  const { data, error } = await createPublicClient({ noStore: true }).rpc("published_reviews", { p_limit: limit });
  if (error || !data) {
    if (error) console.error("[reviews] public read failed", error.code);
    return empty;
  }
  const d = data as unknown as { count: number; average: number | string | null; items: PublicReview[] };
  return {
    count: Number(d.count) || 0,
    average: d.average === null ? null : Number(d.average),
    items: d.items ?? [],
  };
}

export type InvitationInfo =
  | { state: "invalid" | "expired" | "used" }
  | { state: "valid"; first_name: string; suggested_name: string; city: string | null; vehicle: string };

/** What the public review form needs for a token (never cached: single use). */
export async function getInvitationInfo(token: string): Promise<InvitationInfo> {
  if (!isSupabaseConfigured()) return { state: "invalid" };
  const { data, error } = await createPublicClient({ noStore: true }).rpc("review_invitation_info", { p_token: token });
  if (error || !data) return { state: "invalid" };
  return data as unknown as InvitationInfo;
}

export type AdminReview = {
  id: string;
  reservation_id: string;
  display_name: string;
  city: string | null;
  rating: number;
  comment: string;
  locale: string;
  status: ReviewStatus;
  submitted_at: string;
  moderated_at: string | null;
  published_at: string | null;
  rejection_reason: string | null;
  vehicle_id: string | null;
  reservation: { reference: string; vehicle: { brand: string; model: string } | null; customer: { full_name: string } | null } | null;
};

/** Staff list (RLS: owner and managers). */
export async function listReviews(filters: { status: ReviewStatus | "all"; rating?: number }) {
  const supabase = await createClient();
  let q = supabase
    .from("reviews")
    .select(
      "id, reservation_id, display_name, city, rating, comment, locale, status, submitted_at, moderated_at, published_at, rejection_reason, vehicle_id, reservation:reservations(reference, vehicle:vehicles(brand, model), customer:customers(full_name))",
    )
    .order("submitted_at", { ascending: false })
    .limit(200);
  if (filters.status !== "all") q = q.eq("status", filters.status);
  if (filters.rating) q = q.eq("rating", filters.rating);
  const { data, error } = await q;
  if (error) console.error("[reviews] list failed", error.code, error.message);
  return (data ?? []) as unknown as AdminReview[];
}

export async function reviewCounts() {
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("status, rating");
  const rows = data ?? [];
  const approved = rows.filter((r) => r.status === "approved");
  return {
    pending: rows.filter((r) => r.status === "pending").length,
    approved: approved.length,
    rejected: rows.filter((r) => r.status === "rejected").length,
    average: approved.length ? Math.round((approved.reduce((s, r) => s + r.rating, 0) / approved.length) * 10) / 10 : null,
  };
}

/** Review state of one reservation, for its detail page. */
export async function getReservationReviewState(reservationId: string) {
  const supabase = await createClient();
  const [{ data: review }, { data: invite }] = await Promise.all([
    supabase.from("reviews").select("id, status, rating").eq("reservation_id", reservationId).maybeSingle(),
    supabase.from("review_invitations").select("expires_at, used_at").eq("reservation_id", reservationId).maybeSingle(),
  ]);
  return { review, invite };
}
