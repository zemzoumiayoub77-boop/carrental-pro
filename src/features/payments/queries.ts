import "server-only";
import { createClient } from "@/lib/supabase/server";
import { companyInstant, companyParts } from "@/lib/datetime";
import type { Payment, PaymentKind, PaymentMethod, PaymentStatus, ReservationPaymentSummary } from "@/types/database";
import type { PaymentFilters } from "./schemas";

/**
 * Payments are read with the staff member's session (RLS: staff only).
 * Amounts come back from Postgres as numeric strings: always Number() them.
 */

export type PaymentLine = {
  id: string;
  receiptNumber: string;
  kind: PaymentKind;
  method: PaymentMethod;
  amountMad: number;
  receivedAt: string;
  reference: string | null;
  note: string | null;
  recordedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  voidReason: string | null;
};

export type PaymentSummary = {
  status: PaymentStatus;
  totalMad: number;
  paidMad: number;
  balanceMad: number;
  refundedMad: number;
  feesPaidMad: number;
  depositHeldMad: number;
  depositMad: number;
};

const PAYMENT_COLUMNS =
  "id, receipt_number, kind, method, amount_mad, received_at, reference, note, recorded_by, voided_at, voided_by, void_reason";

function toSummary(s: ReservationPaymentSummary): PaymentSummary {
  return {
    status: s.payment_status,
    totalMad: Number(s.total_mad),
    paidMad: Number(s.paid_mad),
    balanceMad: Number(s.balance_mad),
    refundedMad: Number(s.refunded_mad),
    feesPaidMad: Number(s.fees_paid_mad),
    depositHeldMad: Number(s.deposit_held_mad),
    depositMad: Number(s.deposit_mad),
  };
}

function toLine(p: Pick<Payment, keyof Payment>, names: Map<string, string>): PaymentLine {
  return {
    id: p.id,
    receiptNumber: p.receipt_number,
    kind: p.kind,
    method: p.method,
    amountMad: Number(p.amount_mad),
    receivedAt: p.received_at,
    reference: p.reference,
    note: p.note,
    recordedBy: p.recorded_by ? (names.get(p.recorded_by) ?? null) : null,
    voidedAt: p.voided_at,
    voidedBy: p.voided_by ? (names.get(p.voided_by) ?? null) : null,
    voidReason: p.void_reason,
  };
}

async function staffNames(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("staff_profiles").select("id, full_name");
  return new Map((data ?? []).map((s) => [s.id, s.full_name]));
}

/** Ledger + status of one reservation. */
export async function getReservationPayments(reservationId: string) {
  const supabase = await createClient();
  const [summary, payments, names] = await Promise.all([
    supabase.from("reservation_payment_summary").select("*").eq("reservation_id", reservationId).maybeSingle(),
    supabase
      .from("payments")
      .select(PAYMENT_COLUMNS)
      .eq("reservation_id", reservationId)
      .order("received_at", { ascending: true }),
    staffNames(supabase),
  ]);
  if (summary.error) throw new Error(`getReservationPayments: ${summary.error.message}`);
  if (payments.error) throw new Error(`getReservationPayments: ${payments.error.message}`);
  return {
    summary: summary.data ? toSummary(summary.data) : null,
    payments: (payments.data ?? []).map((p) => toLine(p as Payment, names)),
  };
}

/** Payment status for a page of reservations (one query). */
export async function getPaymentStatuses(reservationIds: string[]): Promise<Map<string, PaymentStatus>> {
  if (reservationIds.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase
    .from("reservation_payment_summary")
    .select("reservation_id, payment_status")
    .in("reservation_id", reservationIds);
  return new Map((data ?? []).map((s) => [s.reservation_id, s.payment_status]));
}

const PAGE_SIZE = 30;

/** Default period: the current month, in Casablanca time. */
export function defaultPeriod(nowIso: string) {
  const today = companyParts(nowIso).date;
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export type PaymentListRow = PaymentLine & {
  reservationId: string;
  reservationRef: string;
  customerName: string;
};

export async function listPayments(filters: PaymentFilters & { from: string; to: string }) {
  const supabase = await createClient();
  // Casablanca calendar days → exact UTC instants (the DB function does the same).
  const fromIso = companyInstant(filters.from, "00:00")!;
  const next = new Date(`${filters.to}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const toIso = companyInstant(next.toISOString().slice(0, 10), "00:00")!;
  let query = supabase
    .from("payments")
    .select(`${PAYMENT_COLUMNS}, reservation_id, reservations(reference, customers(full_name))`, { count: "exact" })
    .gte("received_at", fromIso)
    .lt("received_at", toIso)
    .order("received_at", { ascending: false })
    .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  if (filters.method) query = query.eq("method", filters.method);
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (!filters.voided) query = query.is("voided_at", null);

  const [list, totals, names] = await Promise.all([
    query,
    supabase.rpc("payment_totals", {
      p_from: filters.from,
      p_to: filters.to,
      p_method: filters.method,
      p_kind: filters.kind,
      p_include_voided: !!filters.voided,
    }),
    staffNames(supabase),
  ]);
  if (list.error) throw new Error(`listPayments: ${list.error.message}`);
  if (totals.error) throw new Error(`payment_totals: ${totals.error.message}`);

  const rows: PaymentListRow[] = (list.data ?? []).map((p) => {
      const res = p.reservations as unknown as { reference: string; customers: { full_name: string } | null } | null;
      return {
        ...toLine(p as unknown as Payment, names),
        reservationId: p.reservation_id,
        reservationRef: res?.reference ?? "—",
        customerName: res?.customers?.full_name ?? "—",
      };
    });

  const t = totals.data as {
    count: number;
    net_mad: number;
    deposits_in_mad: number;
    deposits_out_mad: number;
    by_method: Partial<Record<PaymentMethod, number>>;
  };
  return {
    rows,
    total: list.count ?? 0,
    pages: Math.max(1, Math.ceil((list.count ?? 0) / PAGE_SIZE)),
    totals: {
      count: Number(t.count),
      netMad: Number(t.net_mad),
      depositsInMad: Number(t.deposits_in_mad),
      depositsOutMad: Number(t.deposits_out_mad),
      byMethod: Object.fromEntries(Object.entries(t.by_method ?? {}).map(([k, v]) => [k, Number(v)])) as Partial<
        Record<PaymentMethod, number>
      >,
    },
  };
}

/** Everything needed to print one receipt. */
export async function getReceipt(paymentId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select(
      `${PAYMENT_COLUMNS}, reservation_id, reservations(reference, start_at, end_at, customers(full_name, phone), vehicles(brand, model, year, plate_number))`,
    )
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw new Error(`getReceipt: ${error.message}`);
  if (!data) return null;
  const names = await staffNames(supabase);
  const res = data.reservations as unknown as {
    reference: string;
    start_at: string;
    end_at: string;
    customers: { full_name: string; phone: string } | null;
    vehicles: { brand: string; model: string; year: number; plate_number: string } | null;
  };
  return { payment: toLine(data as unknown as Payment, names), reservationId: data.reservation_id, reservation: res };
}
