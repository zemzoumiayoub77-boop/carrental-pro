"use client";

import { useActionState, useMemo, useState } from "react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { createStaffBookingAction } from "../actions";
import { TimeSelect } from "./reservation-forms";

type Option = { id: string; label: string };

export function StaffBookingForm({
  locale,
  messages,
  vehicles,
  customers,
  locations,
  canSetPrice,
  defaults,
}: {
  locale: string;
  messages: Partial<Messages>;
  vehicles: Option[];
  customers: { id: string; full_name: string; phone: string; is_blacklisted: boolean }[];
  locations: Option[];
  canSetPrice: boolean;
  defaults: { vehicleId?: string; from: string; to: string };
}) {
  const t = useMemo(() => createTranslator(messages as Messages), [messages]);
  const [state, action] = useActionState(createStaffBookingAction, initialActionState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const [mode, setMode] = useState<"existing" | "new">((v.customer_mode as "existing" | "new") ?? "existing");
  const sources = ["phone", "whatsapp", "walk_in", "admin"] as const;

  return (
    <form key={formKey(state)} action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="customer_mode" value={mode} />
      {state.error && <Alert>{state.error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t("reservations.form.customer")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div role="radiogroup" className="inline-flex w-fit rounded-[var(--radius-control)] border border-slate-200 bg-mist p-1">
            {(["existing", "new"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-sm font-medium",
                  mode === m ? "bg-ink text-white" : "text-slate-600 hover:text-ink",
                )}
              >
                {m === "existing" ? t("reservations.form.existing") : t("reservations.form.newCustomer")}
              </button>
            ))}
          </div>
          {mode === "existing" ? (
            <Field id="customer_id" label={t("reservations.form.chooseCustomer")} error={err.customer_id}>
              <Select id="customer_id" name="customer_id" defaultValue={v.customer_id ?? ""} aria-invalid={!!err.customer_id}>
                <option value="">—</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.is_blacklisted ? "⚠ " : ""}
                    {c.full_name} · {formatPhone(c.phone)}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="full_name" label={t("reservations.form.fullName")} error={err.full_name}>
                <Input id="full_name" name="full_name" defaultValue={v.full_name} aria-invalid={!!err.full_name} />
              </Field>
              <Field id="phone" label={t("reservations.form.phone")} error={err.phone}>
                <Input id="phone" name="phone" type="tel" dir="ltr" defaultValue={v.phone} aria-invalid={!!err.phone} />
              </Field>
              <Field id="email" label={t("reservations.form.email")} error={err.email}>
                <Input id="email" name="email" type="email" dir="ltr" defaultValue={v.email} />
              </Field>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("reservations.sections.rental")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="vehicle_id" label={t("reservations.form.vehicle")} error={err.vehicle_id}>
            <Select id="vehicle_id" name="vehicle_id" defaultValue={v.vehicle_id ?? defaults.vehicleId ?? vehicles[0]?.id}>
              {vehicles.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="source" label={t("reservations.form.source")}>
            <Select id="source" name="source" defaultValue={v.source ?? "phone"}>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {t(`sources.${s}`)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field id="from" label={t("reservations.form.from")} error={err.from}>
              <Input id="from" name="from" type="date" dir="ltr" defaultValue={v.from ?? defaults.from} required />
            </Field>
            <Field id="from_time" label={t("reservations.form.time")}>
              <TimeSelect id="from_time" name="from_time" value={v.from_time ?? "10:00"} />
            </Field>
          </div>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field id="to" label={t("reservations.form.to")} error={err.to}>
              <Input id="to" name="to" type="date" dir="ltr" defaultValue={v.to ?? defaults.to} required />
            </Field>
            <Field id="to_time" label={t("reservations.form.time")}>
              <TimeSelect id="to_time" name="to_time" value={v.to_time ?? "10:00"} />
            </Field>
          </div>
          <Field id="pickup_location_id" label={t("reservations.form.pickup")}>
            <Select id="pickup_location_id" name="pickup_location_id" defaultValue={v.pickup_location_id ?? locations[0]?.id}>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="return_location_id" label={t("reservations.form.dropoff")}>
            <Select id="return_location_id" name="return_location_id" defaultValue={v.return_location_id ?? locations[0]?.id}>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("reservations.form.price")}</CardTitle>
          {!canSetPrice && <p className="text-sm text-muted">{t("reservations.form.managersOnly")}</p>}
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="daily_rate_mad" label={t("reservations.form.dailyRate")} hint={t("reservations.form.dailyRateHint")} error={err.daily_rate_mad}>
            <Input id="daily_rate_mad" name="daily_rate_mad" type="number" min={1} step="0.01" dir="ltr" disabled={!canSetPrice} defaultValue={v.daily_rate_mad} />
          </Field>
          <Field id="discount_mad" label={t("reservations.form.discount")} error={err.discount_mad}>
            <Input id="discount_mad" name="discount_mad" type="number" min={0} step="0.01" dir="ltr" disabled={!canSetPrice} defaultValue={v.discount_mad} />
          </Field>
          <Field id="internal_notes" label={t("reservations.form.notes")}>
            <Textarea id="internal_notes" name="internal_notes" rows={3} defaultValue={v.internal_notes} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-slate-800">{t("reservations.form.status")}</legend>
            {(["pending", "confirmed"] as const).map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="radio" name="status" value={s} defaultChecked={(v.status ?? "confirmed") === s} className="size-4 accent-gold-600" />
                {s === "pending" ? t("reservations.form.statusPending") : t("reservations.form.statusConfirmed")}
              </label>
            ))}
          </fieldset>
        </CardContent>
      </Card>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex justify-end border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:bottom-0">
        <SubmitButton pendingLabel={t("form.saving")}>{t("reservations.form.submit")}</SubmitButton>
      </div>
    </form>
  );
}
