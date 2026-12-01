"use client";

import { useActionState, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { PAYMENT_METHODS } from "@/features/payments/schemas";
import { recordExpenseAction, voidExpenseAction } from "../actions";
import { EXPENSE_CATEGORIES } from "../schemas";

type Common = { locale: string; messages: Partial<Messages> };
const useT = (messages: Partial<Messages>) => useMemo(() => createTranslator(messages as Messages), [messages]);

export function ExpenseForm({
  locale,
  messages,
  today,
  vehicles,
}: Common & { today: string; vehicles: { id: string; label: string; archived: boolean }[] }) {
  const t = useT(messages);
  const [state, action] = useActionState(recordExpenseAction, initialActionState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};

  return (
    <form key={formKey(state)} action={action} className="grid gap-3 sm:grid-cols-2" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.error && <Alert className="sm:col-span-2">{state.error}</Alert>}
      <Field id="exp-date" label={t("finance.expenses.fields.spentOn")} error={err.spent_on}>
        <Input id="exp-date" name="spent_on" type="date" dir="ltr" max={today} defaultValue={v.spent_on ?? today} required />
      </Field>
      <Field id="exp-amount" label={t("finance.expenses.fields.amount")} error={err.amount_mad}>
        <Input
          id="exp-amount"
          name="amount_mad"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="0.01"
          dir="ltr"
          required
          defaultValue={v.amount_mad}
          aria-invalid={!!err.amount_mad}
        />
      </Field>
      <Field id="exp-category" label={t("finance.expenses.fields.category")}>
        <Select id="exp-category" name="category" defaultValue={v.category ?? "fuel"}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`finance.categories.${c}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="exp-method" label={t("finance.expenses.fields.method")}>
        <Select id="exp-method" name="method" defaultValue={v.method ?? "cash"}>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(`payments.methods.${m}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="exp-vehicle" label={t("finance.expenses.fields.vehicle")} className="sm:col-span-2">
        <Select id="exp-vehicle" name="vehicle_id" defaultValue={v.vehicle_id ?? ""}>
          <option value="">{t("finance.expenses.fields.noVehicle")}</option>
          {vehicles.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
              {x.archived ? ` (${t("finance.expenses.fields.archived")})` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="exp-supplier" label={t("finance.expenses.fields.supplier")} error={err.supplier} className="sm:col-span-2">
        <Input id="exp-supplier" name="supplier" maxLength={120} autoComplete="off" defaultValue={v.supplier} />
      </Field>
      <Field id="exp-description" label={t("finance.expenses.fields.description")} error={err.description} className="sm:col-span-2">
        <Textarea
          id="exp-description"
          name="description"
          rows={2}
          minLength={2}
          maxLength={500}
          required
          autoComplete="off"
          defaultValue={v.description}
          aria-invalid={!!err.description}
        />
      </Field>
      <p className="flex gap-2 rounded-[var(--radius-control)] bg-mist p-3 text-xs text-slate-700 sm:col-span-2">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-700" />
        {t("finance.expenses.cardWarning")}
      </p>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel={t("form.saving")}>{t("finance.expenses.save")}</SubmitButton>
      </div>
    </form>
  );
}

/** Managers void an expense with a reason; it stays visible, marked as voided. */
export function VoidExpenseForm({ locale, messages, expenseId }: Common & { expenseId: string }) {
  const t = useT(messages);
  const [state, action] = useActionState(voidExpenseAction, initialActionState);
  const [open, setOpen] = useState(!!state.error);

  if (!open && !state.error) {
    return (
      <Button variant="ghost" size="sm" className="text-red-700 hover:bg-red-50" onClick={() => setOpen(true)}>
        {t("finance.expenses.void")}
      </Button>
    );
  }
  return (
    <form action={action} className="flex w-full min-w-64 flex-col gap-2 rounded-[var(--radius-control)] border border-red-200 bg-red-50/50 p-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={expenseId} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field id={`void-exp-${expenseId}`} label={t("finance.expenses.voidReason")}>
        <Input id={`void-exp-${expenseId}`} name="reason" required minLength={3} maxLength={300} defaultValue={state.values?.reason} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t("form.cancel")}
        </Button>
        <SubmitButton variant="danger" size="sm">
          {t("finance.expenses.voidConfirm")}
        </SubmitButton>
      </div>
    </form>
  );
}
