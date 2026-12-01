"use client";

import { useActionState, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { TimeSelect } from "@/features/reservations/components/reservation-forms";
import { recordPaymentAction, voidPaymentAction } from "../actions";
import { PAYMENT_KINDS, PAYMENT_METHODS } from "../schemas";

type Common = { locale: string; messages: Partial<Messages> };
const useT = (messages: Partial<Messages>) => useMemo(() => createTranslator(messages as Messages), [messages]);

/** Record a payment. The suggested amount is the balance due. */
export function RecordPaymentForm({
  locale,
  messages,
  reservationId,
  suggestedAmount,
  today,
  now,
}: Common & { reservationId: string; suggestedAmount: number; today: string; now: string }) {
  const t = useT(messages);
  const [state, action] = useActionState(recordPaymentAction, initialActionState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const [kind, setKind] = useState(v.kind ?? "rental");

  return (
    <form key={formKey(state)} action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="reservation_id" value={reservationId} />
      {state.error && <Alert>{state.error}</Alert>}
      <p className="flex gap-2 rounded-[var(--radius-control)] bg-mist p-3 text-xs text-slate-700">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-700" />
        {t("payments.cardWarning")}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field id="pay-kind" label={t("payments.fields.kind")}>
          <Select id="pay-kind" name="kind" defaultValue={kind} onChange={(e) => setKind(e.target.value)}>
            {PAYMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`payments.kinds.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="pay-method" label={t("payments.fields.method")}>
          <Select id="pay-method" name="method" defaultValue={v.method ?? "cash"}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`payments.methods.${m}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field id="pay-amount" label={t("payments.fields.amount")} error={err.amount_mad}>
        <Input
          id="pay-amount"
          name="amount_mad"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="0.01"
          dir="ltr"
          required
          defaultValue={v.amount_mad ?? (kind === "rental" && suggestedAmount > 0 ? String(suggestedAmount) : "")}
          aria-invalid={!!err.amount_mad}
        />
      </Field>
      <div className="grid grid-cols-[1fr_6.5rem] gap-3">
        <Field id="pay-date" label={t("payments.fields.receivedAt")} error={err.date}>
          <Input id="pay-date" name="date" type="date" dir="ltr" max={today} defaultValue={v.date ?? today} required />
        </Field>
        <Field id="pay-time" label={t("payments.fields.time")}>
          <TimeSelect id="pay-time" name="time" value={v.time ?? now} />
        </Field>
      </div>
      <Field id="pay-reference" label={t("payments.fields.reference")} error={err.reference}>
        <Input
          id="pay-reference"
          name="reference"
          maxLength={60}
          dir="ltr"
          autoComplete="off"
          defaultValue={v.reference}
          aria-invalid={!!err.reference}
        />
      </Field>
      <Field id="pay-note" label={t("payments.fields.note")} error={err.note}>
        <Textarea id="pay-note" name="note" rows={2} maxLength={500} autoComplete="off" defaultValue={v.note} aria-invalid={!!err.note} />
      </Field>
      <SubmitButton pendingLabel={t("form.saving")}>{t("payments.record")}</SubmitButton>
    </form>
  );
}

/** Managers void a payment with a reason; it stays in the ledger. */
export function VoidPaymentForm({
  locale,
  messages,
  paymentId,
  reservationId,
}: Common & { paymentId: string; reservationId: string }) {
  const t = useT(messages);
  const [state, action] = useActionState(voidPaymentAction, initialActionState);
  const [open, setOpen] = useState(!!state.error);

  if (!open && !state.error) {
    return (
      <Button variant="ghost" size="sm" className="text-red-700 hover:bg-red-50" onClick={() => setOpen(true)}>
        {t("payments.void")}
      </Button>
    );
  }
  return (
    <form action={action} className="flex w-full flex-col gap-2 rounded-[var(--radius-control)] border border-red-200 bg-red-50/50 p-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={paymentId} />
      <input type="hidden" name="reservation_id" value={reservationId} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field id={`void-${paymentId}`} label={t("payments.voidReason")}>
        <Input
          id={`void-${paymentId}`}
          name="reason"
          required
          minLength={3}
          maxLength={300}
          placeholder={t("payments.voidReasonPlaceholder")}
          defaultValue={state.values?.reason}
        />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t("form.cancel")}
        </Button>
        <SubmitButton variant="danger" size="sm">
          {t("payments.voidSubmit")}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Opens the browser's print dialog (receipt page). */
export function PrintButton({ label }: { label: string }) {
  return (
    <Button variant="primary" onClick={() => window.print()} className="print:hidden">
      {label}
    </Button>
  );
}
