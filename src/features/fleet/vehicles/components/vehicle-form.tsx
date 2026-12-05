"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Alert, CheckboxField, Field, Input, Select } from "@/components/ui/form";
import { I18nInputs } from "@/components/ui/i18n-inputs";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formKey, initialActionState } from "@/lib/form";
import type { Locale } from "@/i18n/config";
import type { I18nText, Vehicle } from "@/types/database";
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_FEATURES, VEHICLE_STATUSES } from "../../constants";
import { saveVehicleAction } from "../actions";

export type VehicleFormLabels = {
  sections: Record<"identity" | "specs" | "pricing" | "rules" | "description" | "features" | "visibility" | "papers", string>;
  fields: Record<string, string>;
  status: Record<string, string>;
  transmission: Record<string, string>;
  fuel: Record<string, string>;
  features: Record<string, string>;
  langs: { fr: string; ar: string; en: string };
  save: string;
  saving: string;
};

export function VehicleForm({
  locale,
  vehicle,
  categories,
  labels,
  readOnly = false,
}: {
  locale: Locale;
  vehicle?: Vehicle;
  categories: { id: string; label: string }[];
  labels: VehicleFormLabels;
  readOnly?: boolean;
}) {
  const [state, action] = useActionState(saveVehicleAction, initialActionState);
  const v = state.values;
  const err = state.fieldErrors ?? {};
  const val = (key: keyof Vehicle, fallback: string | number = "") =>
    v?.[key] ?? (vehicle ? String(vehicle[key] ?? "") : String(fallback));
  const checked = (key: "is_published" | "is_featured") => (v ? v[key] === "on" : (vehicle?.[key] ?? false));
  const features = v ? (v.features ?? "").split(",") : (vehicle?.features ?? ["ac"]);
  const f = labels.fields;

  /** Optional number (empty allowed). */
  const optNum = (name: keyof Vehicle, label: string, opts: { min?: number; max?: number; step?: string; hint?: string } = {}) => (
    <Field id={name} label={label} error={err[name]} hint={opts.hint}>
      <Input
        id={name}
        name={name}
        type="number"
        inputMode="decimal"
        min={opts.min}
        max={opts.max}
        step={opts.step ?? "1"}
        dir="ltr"
        defaultValue={val(name)}
        aria-invalid={!!err[name]}
      />
    </Field>
  );
  const day = (name: keyof Vehicle, label: string) => (
    <Field id={name} label={label} error={err[name]}>
      <Input id={name} name={name} type="date" dir="ltr" defaultValue={val(name)} aria-invalid={!!err[name]} />
    </Field>
  );

  const num = (name: keyof Vehicle, label: string, opts: { min?: number; max?: number; step?: string; fallback?: number; hint?: string } = {}) => (
    <Field id={name} label={label} error={err[name]} hint={opts.hint}>
      <Input
        id={name}
        name={name}
        type="number"
        inputMode="decimal"
        min={opts.min}
        max={opts.max}
        step={opts.step ?? "1"}
        dir="ltr"
        defaultValue={val(name, opts.fallback ?? "")}
        aria-invalid={!!err[name]}
        required
      />
    </Field>
  );

  return (
    <form key={`${formKey(state)}:${vehicle?.updated_at ?? "new"}`} action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {vehicle && <input type="hidden" name="id" value={vehicle.id} />}
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      <fieldset disabled={readOnly} className="contents">
        <Card>
          <CardHeader>
            <CardTitle>{labels.sections.identity}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field id="category_id" label={f.category} error={err.category_id}>
              <Select id="category_id" name="category_id" defaultValue={val("category_id", categories[0]?.id)} required>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="brand" label={f.brand} error={err.brand}>
              <Input id="brand" name="brand" defaultValue={val("brand")} required aria-invalid={!!err.brand} />
            </Field>
            <Field id="model" label={f.model} error={err.model}>
              <Input id="model" name="model" defaultValue={val("model")} required aria-invalid={!!err.model} />
            </Field>
            {num("year", f.year, { min: 1990, max: new Date().getFullYear() + 1, fallback: new Date().getFullYear() })}
            <Field id="plate_number" label={f.plate} error={err.plate_number} hint={f.plateHint}>
              <Input id="plate_number" name="plate_number" dir="ltr" defaultValue={val("plate_number")} required aria-invalid={!!err.plate_number} />
            </Field>
            <Field id="color" label={f.color} error={err.color}>
              <Input id="color" name="color" defaultValue={val("color")} />
            </Field>
            <Field id="vin" label={f.vin} error={err.vin}>
              <Input id="vin" name="vin" dir="ltr" maxLength={17} defaultValue={val("vin")} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{labels.sections.specs}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field id="transmission" label={f.transmission} error={err.transmission}>
              <Select id="transmission" name="transmission" defaultValue={val("transmission", "manual")}>
                {TRANSMISSIONS.map((x) => (
                  <option key={x} value={x}>
                    {labels.transmission[x]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="fuel_type" label={f.fuel} error={err.fuel_type}>
              <Select id="fuel_type" name="fuel_type" defaultValue={val("fuel_type", "diesel")}>
                {FUEL_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {labels.fuel[x]}
                  </option>
                ))}
              </Select>
            </Field>
            {num("mileage_km", f.mileage, { min: 0, fallback: 0 })}
            {num("seats", f.seats, { min: 1, max: 20, fallback: 5 })}
            {num("doors", f.doors, { min: 2, max: 6, fallback: 5 })}
            {num("luggage", f.luggage, { min: 0, max: 15, fallback: 2 })}
          </CardContent>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{labels.sections.pricing}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {num("base_daily_rate_mad", f.dailyRate, { min: 1, step: "0.01", hint: f.dailyRateHint })}
              {num("deposit_mad", f.deposit, { min: 0, step: "0.01", fallback: 5000 })}
              {optNum("included_km_per_day", f.includedKm, { min: 1, max: 5000, hint: f.includedKmHint })}
              <div className="hidden sm:block" />
              {optNum("long_rental_min_days", f.longMinDays, { min: 2, max: 365, hint: f.longHint })}
              {optNum("long_rental_daily_rate_mad", f.longRate, { min: 1, step: "0.01" })}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{labels.sections.rules}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {num("min_driver_age", f.minAge, { min: 18, max: 99, fallback: 21 })}
              {num("min_license_years", f.minLicense, { min: 0, max: 50, fallback: 2 })}
            </CardContent>
          </Card>
        </div>

        <Card id="papers" className="scroll-mt-24">
          <CardHeader>
            <CardTitle>{labels.sections.papers}</CardTitle>
            <p className="text-sm text-muted">{f.papersHint}</p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {day("insurance_expires_on", f.insurance)}
            {day("inspection_due_on", f.inspection)}
            {day("vignette_expires_on", f.vignette)}
            {day("registration_expires_on", f.registration)}
            {day("oil_change_due_on", f.oilDate)}
            {optNum("oil_change_due_km", f.oilKm, { min: 0 })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{labels.sections.description}</CardTitle>
          </CardHeader>
          <CardContent>
            <I18nInputs
              name="description"
              label={f.description}
              multiline
              defaultValue={vehicle?.description as I18nText | undefined}
              values={v}
              errors={err}
              langLabels={labels.langs}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{labels.sections.features}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {VEHICLE_FEATURES.map((feature) => (
              <CheckboxField
                key={feature}
                name="features"
                value={feature}
                label={labels.features[feature]}
                defaultChecked={features.includes(feature)}
              />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{labels.sections.visibility}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <Field id="status" label={f.status} error={err.status}>
              <Select id="status" name="status" defaultValue={val("status", "active")}>
                {VEHICLE_STATUSES.map((x) => (
                  <option key={x} value={x}>
                    {labels.status[x]}
                  </option>
                ))}
              </Select>
            </Field>
            <CheckboxField name="is_published" label={f.published} hint={f.publishedHint} defaultChecked={checked("is_published")} />
            <CheckboxField name="is_featured" label={f.featured} hint={f.featuredHint} defaultChecked={checked("is_featured")} />
          </CardContent>
        </Card>
      </fieldset>

      {!readOnly && (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex items-center justify-end gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:bottom-0">
          {/* Repeated next to the button: the save button is at the bottom, the alerts at the top. */}
          {state.success && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 aria-hidden className="size-4 shrink-0" />
              {state.success}
            </p>
          )}
          {state.error && <p className="text-sm font-medium text-red-700">{state.error}</p>}
          <SubmitButton pendingLabel={labels.saving}>{labels.save}</SubmitButton>
        </div>
      )}
    </form>
  );
}
