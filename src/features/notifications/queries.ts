import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { NotificationLogEntry } from "@/types/database";

/** Read with the staff session (RLS: agents see booking e-mails, managers all). */

export async function getReservationNotifications(reservationId: string): Promise<NotificationLogEntry[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notification_log")
    .select("*")
    .eq("reservation_id", reservationId)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []) as NotificationLogEntry[];
}

export const notificationFiltersSchema = z.object({
  status: z.enum(["sent", "failed", "skipped"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

const PAGE_SIZE = 30;

export async function listNotifications(filters: z.infer<typeof notificationFiltersSchema>) {
  const supabase = await createClient();
  let query = supabase
    .from("notification_log")
    .select("*, reservations(reference)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  if (filters.status) query = query.eq("status", filters.status);
  const { data, count, error } = await query;
  if (error) throw new Error(`listNotifications: ${error.message}`);
  return {
    rows: (data ?? []).map((n) => ({
      ...(n as unknown as NotificationLogEntry),
      reference: (n as unknown as { reservations: { reference: string } | null }).reservations?.reference ?? null,
    })),
    total: count ?? 0,
    pages: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
  };
}
