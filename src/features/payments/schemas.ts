import { z } from "zod";
import { optionalText } from "@/lib/form";
import type { PaymentKind, PaymentMethod, PaymentStatus } from "@/types/database";

export const PAYMENT_KINDS = ["rental", "deposit", "deposit_refund", "fee", "refund"] as const satisfies readonly PaymentKind[];
export const PAYMENT_METHODS = ["cash", "card", "transfer", "cheque", "other"] as const satisfies readonly PaymentMethod[];
export const PAYMENT_STATUSES = ["unpaid", "partially_paid", "paid", "refunded"] as const satisfies readonly PaymentStatus[];

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const paymentSchema = z.object({
  reservation_id: z.uuid(),
  kind: z.enum(PAYMENT_KINDS),
  method: z.enum(PAYMENT_METHODS),
  amount_mad: z.coerce.number().positive().max(1_000_000).multipleOf(0.01),
  date: day,
  time,
  reference: optionalText(60),
  note: optionalText(500),
});

export const voidPaymentSchema = z.object({
  id: z.uuid(),
  reservation_id: z.uuid(),
  reason: z.string().trim().min(3).max(300),
});

export const paymentFiltersSchema = z.object({
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
  method: z.enum(PAYMENT_METHODS).optional().catch(undefined),
  kind: z.enum(PAYMENT_KINDS).optional().catch(undefined),
  voided: z.literal("1").optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type PaymentFilters = z.infer<typeof paymentFiltersSchema>;
