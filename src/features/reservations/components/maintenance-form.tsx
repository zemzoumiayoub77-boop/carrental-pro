"use client";

import { useActionState, useMemo } from "react";
import Link from "next/link";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveMaintenanceAction } from "../actions";
import { TimeSelect } from "./reservation-forms";

export type MaintenanceItem = {
  id: string;
  vehicleId: string;
  kind: "maintenance" | "other";
  reason: string | null;
  note: string | null;
  from: string;
  fromTime: string;
  to: string;
  toTime: string;
};

export function MaintenanceForm({
  locale,
  messages,
  vehicles,
  item,
  defaults,
  cancelHref,
}: {
  locale: string;
  messages: Partial<Messages>;
  vehicles: { id: string; label: string }[];
  item?: MaintenanceItem;
  defaults: { vehicleId?: string; from: string; to: string };
  cancelHref: string;
}) {
  const t = useMemo(() => createTranslator(messages as Messages), [messages]);
  const [state, action] = useActionState(saveMaintenanceAction, initialActionState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};

  return (
    <form key={formKey(state)} action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {item && <input type="hidden" name="id" value={item.id} />}
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="vehicle_id" label={t("maintenance.vehicle")} error={err.vehicle_id}>
          <Select id="vehicle_id" name="vehicle_id" defaultValue={v.vehicle_id ?? item?.vehicleId ?? defaults.vehicleId ?? vehicles[0]?.id}>
            {vehicles.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="kind" label={t("maintenance.kind")}>
          <Select id="kind" name="kind" defaultValue={v.kind ?? item?.kind ?? "maintenance"}>
            <option value="maintenance">{t("maintenance.kinds.maintenance")}</option>
            <option value="other">{t("maintenance.kinds.other")}</option>
          </Select>
        </Field>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field id="m-from" label={t("maintenance.from")} error={err.from}>
            <Input id="m-from" name="from" type="date" dir="ltr" defaultValue={v.from ?? item?.from ?? defaults.from} />
          </Field>
          <Field id="m-from-time" label={t("maintenance.time")}>
            <TimeSelect id="m-from-time" name="from_time" value={v.from_time ?? item?.fromTime ?? "08:00"} />
          </Field>
        </div>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field id="m-to" label={t("maintenance.to")} error={err.to}>
            <Input id="m-to" name="to" type="date" dir="ltr" defaultValue={v.to ?? item?.to ?? defaults.to} />
          </Field>
          <Field id="m-to-time" label={t("maintenance.time")}>
            <TimeSelect id="m-to-time" name="to_time" value={v.to_time ?? item?.toTime ?? "18:00"} />
          </Field>
        </div>
        <Field id="reason" label={t("maintenance.reason")} error={err.reason}>
          <Input id="reason" name="reason" maxLength={200} placeholder={t("maintenance.reasonPlaceholder")} defaultValue={v.reason ?? item?.reason ?? ""} aria-invalid={!!err.reason} />
        </Field>
        <Field id="note" label={t("maintenance.note")}>
          <Textarea id="note" name="note" rows={2} defaultValue={v.note ?? item?.note ?? ""} />
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
          {t("form.cancel")}
        </Link>
        <SubmitButton pendingLabel={t("form.saving")}>{t("form.save")}</SubmitButton>
      </div>
    </form>
  );
}
