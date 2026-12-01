import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DepositHeld, Expense, ExpenseCategory, PaymentMethod } from "@/types/database";
import type { ExpenseFilters } from "./schemas";

/**
 * Finance reads, with the staff member's session: RLS limits expenses and
 * the report to managers and the owner. Amounts come back as numeric strings.
 */

const PAGE_SIZE = 50;

export type ExpenseRow = {
  id: string;
  spentOn: string;
  category: ExpenseCategory;
  amountMad: number;
  method: PaymentMethod;
  vehicleId: string | null;
  vehicleLabel: string | null;
  supplier: string | null;
  description: string;
  recordedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  voidReason: string | null;
};

async function staffNames(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("staff_profiles").select("id, full_name");
  return new Map((data ?? []).map((s) => [s.id, s.full_name]));
}

export async function listExpenses(filters: ExpenseFilters & { from: string; to: string }, opts: { all?: boolean } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("expenses")
    .select(
      "id, spent_on, category, amount_mad, method, vehicle_id, supplier, description, recorded_by, voided_at, voided_by, void_reason, vehicles(brand, model, year, plate_number)",
      { count: "exact" },
    )
    .gte("spent_on", filters.from)
    .lte("spent_on", filters.to)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (filters.category) query = query.eq("category", filters.category);
  if (!filters.voided) query = query.is("voided_at", null);
  if (!opts.all) query = query.range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  else query = query.limit(10_000);

  const [list, names] = await Promise.all([query, staffNames(supabase)]);
  if (list.error) throw new Error(`listExpenses: ${list.error.message}`);
  const rows: ExpenseRow[] = (list.data ?? []).map((e) => {
    const v = e.vehicles as unknown as { brand: string; model: string; year: number; plate_number: string } | null;
    const x = e as unknown as Expense;
    return {
      id: x.id,
      spentOn: x.spent_on,
      category: x.category,
      amountMad: Number(x.amount_mad),
      method: x.method,
      vehicleId: x.vehicle_id,
      vehicleLabel: v ? `${v.brand} ${v.model} ${v.year} · ${v.plate_number}` : null,
      supplier: x.supplier,
      description: x.description,
      recordedBy: x.recorded_by ? (names.get(x.recorded_by) ?? null) : null,
      voidedAt: x.voided_at,
      voidedBy: x.voided_by ? (names.get(x.voided_by) ?? null) : null,
      voidReason: x.void_reason,
    };
  });
  const total = list.count ?? rows.length;
  return {
    rows,
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    sumMad: rows.filter((r) => !r.voidedAt).reduce((s, r) => s + r.amountMad, 0),
  };
}

/** Vehicles for the expense form (including archived ones: past costs). */
export async function listVehicleOptions() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("vehicles")
    .select("id, brand, model, year, plate_number, deleted_at")
    .order("brand")
    .order("model");
  return (data ?? []).map((v) => ({
    id: v.id,
    label: `${v.brand} ${v.model} ${v.year} · ${v.plate_number}`,
    archived: !!v.deleted_at,
  }));
}

export type FinancialReport = {
  from: string;
  to: string;
  revenueMad: number;
  expensesMad: number;
  profitMad: number;
  bookedMad: number;
  bookings: number;
  rentalDays: number;
  depositsInMad: number;
  depositsOutMad: number;
  depositsHeldMad: number;
  toCollectMad: number;
  monthly: { month: string; revenueMad: number; expensesMad: number; profitMad: number }[];
  byCategory: { category: ExpenseCategory; count: number; amountMad: number }[];
  byMethod: Partial<Record<PaymentMethod, number>>;
  byVehicle: { vehicleId: string; label: string; plate: string; rentalDays: number; revenueMad: number; expensesMad: number; profitMad: number }[];
};

type RawReport = {
  from: string;
  to: string;
  revenue_mad: number;
  expenses_mad: number;
  booked_mad: number;
  bookings: number;
  rental_days: number;
  deposits_in_mad: number;
  deposits_out_mad: number;
  deposits_held_mad: number;
  to_collect_mad: number;
  monthly: { month: string; revenue_mad: number; expenses_mad: number }[];
  by_category: { category: ExpenseCategory; count: number; amount_mad: number }[];
  by_method: Partial<Record<PaymentMethod, number>>;
  by_vehicle: { vehicle_id: string; label: string; plate: string; rental_days: number; revenue_mad: number; expenses_mad: number }[];
};

export async function getFinancialReport(from: string, to: string): Promise<FinancialReport> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("financial_report", { p_from: from, p_to: to });
  if (error) throw new Error(`financial_report: ${error.code} ${error.message}`);
  const r = data as unknown as RawReport;
  const n = Number;
  return {
    from: r.from,
    to: r.to,
    revenueMad: n(r.revenue_mad),
    expensesMad: n(r.expenses_mad),
    profitMad: n(r.revenue_mad) - n(r.expenses_mad),
    bookedMad: n(r.booked_mad),
    bookings: n(r.bookings),
    rentalDays: n(r.rental_days),
    depositsInMad: n(r.deposits_in_mad),
    depositsOutMad: n(r.deposits_out_mad),
    depositsHeldMad: n(r.deposits_held_mad),
    toCollectMad: n(r.to_collect_mad),
    monthly: r.monthly.map((m) => ({
      month: m.month,
      revenueMad: n(m.revenue_mad),
      expensesMad: n(m.expenses_mad),
      profitMad: n(m.revenue_mad) - n(m.expenses_mad),
    })),
    byCategory: r.by_category.map((c) => ({ category: c.category, count: n(c.count), amountMad: n(c.amount_mad) })),
    byMethod: Object.fromEntries(Object.entries(r.by_method ?? {}).map(([k, v]) => [k, n(v)])),
    byVehicle: r.by_vehicle.map((v) => ({
      vehicleId: v.vehicle_id,
      label: v.label,
      plate: v.plate,
      rentalDays: n(v.rental_days),
      revenueMad: n(v.revenue_mad),
      expensesMad: n(v.expenses_mad),
      profitMad: n(v.revenue_mad) - n(v.expenses_mad),
    })),
  };
}

/** Bookings currently holding a security deposit, oldest return first. */
export async function listDepositsHeld() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("deposits_held").select("*").order("end_at");
  if (error) throw new Error(`deposits_held: ${error.message}`);
  return (data ?? []).map((d: DepositHeld) => ({
    reservationId: d.reservation_id,
    reference: d.reference,
    status: d.status,
    startAt: d.start_at,
    endAt: d.end_at,
    customerName: d.customer_name,
    customerPhone: d.customer_phone,
    vehicleLabel: d.vehicle_label,
    plate: d.plate_number,
    expectedMad: Number(d.deposit_expected_mad),
    heldMad: Number(d.deposit_held_mad),
  }));
}
export type DepositHeldRow = Awaited<ReturnType<typeof listDepositsHeld>>[number];
