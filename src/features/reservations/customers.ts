import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Customer, ReservationStatus } from "@/types/database";

const sanitize = (q?: string) => (q ?? "").replace(/[^\p{L}\p{N}\s+-]/gu, " ").trim().slice(0, 60);
const BILLABLE: ReservationStatus[] = ["confirmed", "active", "completed"];

export type CustomerRow = Pick<Customer, "id" | "full_name" | "phone" | "email" | "city" | "is_blacklisted" | "created_at"> & {
  bookings: number;
  revenue: number;
  lastStart: string | null;
};

/** Customers with their booking count and revenue (confirmed, active, completed). */
export async function listCustomers(q?: string, page = 1): Promise<{ rows: CustomerRow[]; total: number; pageSize: number }> {
  const supabase = await createClient();
  const pageSize = 50;
  const search = sanitize(q);
  let query = supabase
    .from("customers")
    .select("id, full_name, phone, email, city, is_blacklisted, created_at, reservations(status, total_mad, start_at)", {
      count: "exact",
    })
    .order("full_name");
  if (search) {
    const digits = search.replace(/[^\d]/g, "").replace(/^0/, "");
    const filters = [`full_name.ilike.%${search}%`, `email.ilike.%${search}%`];
    if (digits.length >= 4) filters.push(`phone.ilike.%${digits}%`);
    query = query.or(filters.join(","));
  }
  const from = (Math.max(page, 1) - 1) * pageSize;
  const { data, error, count } = await query.range(from, from + pageSize - 1);
  if (error) throw new Error(`listCustomers: ${error.message}`);

  const rows = (data ?? []).map(({ reservations, ...c }) => {
    const list = (reservations ?? []) as unknown as { status: ReservationStatus; total_mad: number; start_at: string }[];
    const billable = list.filter((r) => BILLABLE.includes(r.status));
    return {
      ...c,
      bookings: list.length,
      revenue: billable.reduce((s, r) => s + Number(r.total_mad), 0),
      lastStart: list.map((r) => r.start_at).sort().at(-1) ?? null,
    };
  });
  return { rows, total: count ?? 0, pageSize };
}

export async function getCustomer(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*, reservations(id, reference, status, source, start_at, end_at, rental_days, total_mad, vehicles(brand, model, year))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getCustomer: ${error.message}`);
  if (!data) return null;
  const { reservations, ...customer } = data;
  const history = ((reservations ?? []) as unknown as {
    id: string;
    reference: string;
    status: ReservationStatus;
    source: string;
    start_at: string;
    end_at: string;
    rental_days: number;
    total_mad: number;
    vehicles: { brand: string; model: string; year: number } | null;
  }[]).sort((a, b) => b.start_at.localeCompare(a.start_at));
  const billable = history.filter((r) => BILLABLE.includes(r.status));
  return {
    customer: customer as Customer,
    history,
    stats: {
      bookings: history.length,
      completed: history.filter((r) => r.status === "completed").length,
      revenue: billable.reduce((s, r) => s + Number(r.total_mad), 0),
      days: billable.reduce((s, r) => s + r.rental_days, 0),
    },
  };
}
