"use client";

import { useActionState, useMemo, useState } from "react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import { TIME_SLOTS } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { rescheduleAction, saveNotesAction, transitionAction } from "../actions";

type Common = { locale: string; messages: Partial<Messages> };
const useT = (messages: Partial<Messages>) => useMemo(() => createTranslator(messages as Messages), [messages]);

type To = "confirmed" | "rejected" | "cancelled" | "active" | "completed" | "no_show";

/** One workflow button (with optional reason/note), backed by transition_reservation(). */
function TransitionForm({
  locale,
  id,
  to,
  label,
  confirm,
  variant,
  reason,
  t,
}: {
  locale: string;
  id: string;
  to: To;
  label: string;
  confirm?: string;
  variant: "primary" | "secondary" | "danger" | "dark";
  reason?: "required" | "optional";
  t: ReturnType<typeof createTranslator>;
}) {
  const [state, action] = useActionState(transitionAction, initialActionState);
  const [open, setOpen] = useState(false);

  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
    </>
  );

  if (!reason) {
    return (
      <form action={action} className="flex flex-col gap-2">
        {hidden}
        {state.error && <Alert>{state.error}</Alert>}
        <ConfirmSubmit confirm={confirm ?? label} variant={variant} size="md" className="w-full">
          {label}
        </ConfirmSubmit>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {!open ? (
        <Button variant={variant} className="w-full" onClick={() => setOpen(true)}>
          {label}
        </Button>
      ) : (
        <form action={action} className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-slate-200 bg-mist p-3">
          {hidden}
          {state.error && <Alert>{state.error}</Alert>}
          <Field id={`note-${to}`} label={reason === "required" ? t("reservations.action.reasonLabel") : t("reservations.action.noteLabel")}>
            <Textarea
              id={`note-${to}`}
              name="note"
              rows={2}
              maxLength={500}
              required={reason === "required"}
              placeholder={reason === "required" ? t("reservations.action.reasonPlaceholder") : undefined}
            />
          </Field>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("form.cancel")}
            </Button>
            <SubmitButton variant={variant} className="flex-1">
              {label}
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}

export function ReservationActions({
  locale,
  messages,
  id,
  status,
}: Common & { id: string; status: string }) {
  const t = useT(messages);
  const p = { locale, id, t };
  const buttons: React.ReactNode[] = [];
  if (status === "pending") {
    buttons.push(
      <TransitionForm key="c" {...p} to="confirmed" variant="primary" label={t("reservations.action.confirm")} confirm={t("reservations.action.confirmConfirm")} />,
      <TransitionForm key="r" {...p} to="rejected" variant="danger" label={t("reservations.action.reject")} reason="required" />,
      <TransitionForm key="x" {...p} to="cancelled" variant="secondary" label={t("reservations.action.cancel")} reason="optional" />,
    );
  } else if (status === "confirmed") {
    buttons.push(
      <TransitionForm key="a" {...p} to="active" variant="primary" label={t("reservations.action.pickup")} confirm={t("reservations.action.pickupConfirm")} />,
      <TransitionForm key="x" {...p} to="cancelled" variant="secondary" label={t("reservations.action.cancel")} reason="optional" />,
      <TransitionForm key="n" {...p} to="no_show" variant="secondary" label={t("reservations.action.no_show")} confirm={t("reservations.action.no_showConfirm")} />,
    );
  } else if (status === "active") {
    buttons.push(
      <TransitionForm key="d" {...p} to="completed" variant="primary" label={t("reservations.action.return")} confirm={t("reservations.action.returnConfirm")} />,
    );
  }
  if (buttons.length === 0) return <p className="text-sm text-muted">{t("reservations.action.none")}</p>;
  return <div className="flex flex-col gap-2">{buttons}</div>;
}

export function NotesForm({
  locale,
  messages,
  id,
  notes,
  flight,
}: Common & { id: string; notes: string | null; flight: string | null }) {
  const t = useT(messages);
  const [state, action] = useActionState(saveNotesAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={id} />
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}
      <Field id="internal_notes" label={t("reservations.fields.notes")}>
        <Textarea id="internal_notes" name="internal_notes" rows={4} defaultValue={state.values?.internal_notes ?? notes ?? ""} />
      </Field>
      <Field id="flight_number" label={t("reservations.fields.flight")} error={state.fieldErrors?.flight_number}>
        <Input id="flight_number" name="flight_number" dir="ltr" maxLength={10} defaultValue={state.values?.flight_number ?? flight ?? ""} />
      </Field>
      <SubmitButton variant="secondary" className="self-end">
        {t("form.save")}
      </SubmitButton>
    </form>
  );
}

export function RescheduleForm({
  locale,
  messages,
  id,
  from,
  fromTime,
  to,
  toTime,
}: Common & { id: string; from: string; fromTime: string; to: string; toTime: string }) {
  const t = useT(messages);
  const [state, action] = useActionState(rescheduleAction, initialActionState);
  const v = state.values;
  return (
    <form key={formKey(state)} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={id} />
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field id="rs-from" label={t("reservations.fields.pickup")}>
          <Input id="rs-from" name="from" type="date" dir="ltr" defaultValue={v?.from ?? from} required />
        </Field>
        <Field id="rs-from-time" label={t("reservations.form.time")}>
          <TimeSelect id="rs-from-time" name="from_time" value={v?.from_time ?? fromTime} />
        </Field>
        <Field id="rs-to" label={t("reservations.fields.return")}>
          <Input id="rs-to" name="to" type="date" dir="ltr" defaultValue={v?.to ?? to} required />
        </Field>
        <Field id="rs-to-time" label={t("reservations.form.time")}>
          <TimeSelect id="rs-to-time" name="to_time" value={v?.to_time ?? toTime} />
        </Field>
      </div>
      <p className="text-xs text-muted">{t("reservations.action.rescheduleHint")}</p>
      <SubmitButton variant="secondary" className="self-end">
        {t("reservations.action.rescheduleSubmit")}
      </SubmitButton>
    </form>
  );
}

/** Half-hour slots; keeps an existing off-grid time selectable. */
export function TimeSelect({ id, name, value, className }: { id: string; name: string; value: string; className?: string }) {
  const options = TIME_SLOTS.includes(value) ? TIME_SLOTS : [...TIME_SLOTS, value].sort();
  return (
    <Select id={id} name={name} dir="ltr" defaultValue={value} className={cn(className)}>
      {options.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </Select>
  );
}
