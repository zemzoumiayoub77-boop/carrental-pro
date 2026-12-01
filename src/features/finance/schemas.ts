import { z } from "zod";
import { optionalText } from "@/lib/form";
import type { ExpenseCategory } from "@/types/database";
import { PAYMENT_METHODS } from "@/features/payments/schemas";

export const EXPENSE_CATEGORIES = [
  "fuel",
  "maintenance",
  "repair",
  "insurance",
  "taxes",
  "cleaning",
  "rent",
  "salaries",
  "marketing",
  "other",
] as const satisfies readonly ExpenseCategory[];

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const expenseSchema = z.object({
  spent_on: day,
  category: z.enum(EXPENSE_CATEGORIES),
  amount_mad: z.coerce.number().positive().max(1_000_000).multipleOf(0.01),
  method: z.enum(PAYMENT_METHODS),
  vehicle_id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  supplier: optionalText(120),
  description: z.string().trim().min(2).max(500),
});

export const voidExpenseSchema = z.object({
  id: z.uuid(),
  reason: z.string().trim().min(3).max(300),
});

export const expenseFiltersSchema = z.object({
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
  category: z.enum(EXPENSE_CATEGORIES).optional().catch(undefined),
  voided: z.literal("1").optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type ExpenseFilters = z.infer<typeof expenseFiltersSchema>;

export const periodSchema = z.object({
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
});

/**
 * Period from the query string: defaults to the current month (1st → today),
 * swaps reversed dates and caps the length at ~10 years (the DB refuses more).
 */
export function resolvePeriod(input: { from?: string; to?: string }, today: string) {
  let from = input.from ?? `${today.slice(0, 7)}-01`;
  let to = input.to ?? today;
  if (from > to) [from, to] = [to, from];
  const maxFrom = `${Number(to.slice(0, 4)) - 10}${to.slice(4)}`;
  if (from < maxFrom) from = maxFrom;
  return { from, to };
}
