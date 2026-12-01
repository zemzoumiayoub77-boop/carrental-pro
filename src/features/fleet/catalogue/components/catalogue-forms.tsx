"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Alert, CheckboxField, Field, Input, Select } from "@/components/ui/form";
import { I18nInputs } from "@/components/ui/i18n-inputs";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { formKey, initialActionState, type ActionState } from "@/lib/form";
import type { Extra, I18nText, Location, VehicleCategory } from "@/types/database";
import { EXTRA_PRICING, LOCATION_TYPES } from "../../constants";
import {
  saveCategoryAction,
  saveDiscountAction,
  saveExtraAction,
  saveLocationAction,
  saveSeasonAction,
} from "../actions";

export type CommonLabels = {
  save: string;
  saving: string;
  cancel: string;
  langs: { fr: string; ar: string; en: string };
};

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** Frame shared by every catalogue editor: hidden fields, errors, buttons. */
function EditorForm({
  action,
  locale,
  id,
  cancelHref,
  common,
  children,
}: {
  action: Action;
  locale: string;
  id?: string;
  cancelHref?: string;
  common: CommonLabels;
  children: (state: ActionState) => React.ReactNode;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form key={formKey(state)} action={formAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {id && <input type="hidden" name="id" value={id} />}
      {state.error && <Alert>{state.error}</Alert>}
      {children(state)}
      <div className="flex justify-end gap-2">
        {cancelHref && (
          <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
            {common.cancel}
          </Link>
        )}
        <SubmitButton pendingLabel={common.saving}>{common.save}</SubmitButton>
      </div>
    </form>
  );
}

const pick = (state: ActionState, key: string, fallback: unknown) => state.values?.[key] ?? String(fallback ?? "");
const checkedOf = (state: ActionState, key: string, fallback: boolean) =>
  state.values ? state.values[key] === "on" : fallback;

function NumberField({
  name,
  label,
  state,
  fallback,
  min,
  max,
  step = "1",
  hint,
}: {
  name: string;
  label: string;
  state: ActionState;
  fallback: unknown;
  min?: number;
  max?: number;
  step?: string;
  hint?: string;
}) {
  const error = state.fieldErrors?.[name];
  return (
    <Field id={name} label={label} error={error} hint={hint}>
      <Input
        id={name}
        name={name}
        type="number"
        inputMode="decimal"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        defaultValue={pick(state, name, fallback)}
        aria-invalid={!!error}
      />
    </Field>
  );
}

// --- Category ----------------------------------------------------------------
export function CategoryForm(props: {
  locale: string;
  item?: VehicleCategory;
  cancelHref?: string;
  common: CommonLabels;
  labels: { name: string; sortOrder: string };
}) {
  const { item, labels, common } = props;
  return (
    <EditorForm action={saveCategoryAction} locale={props.locale} id={item?.id} cancelHref={props.cancelHref} common={common}>
      {(state) => (
        <>
          <I18nInputs name="name" label={labels.name} defaultValue={item?.name} values={state.values} errors={state.fieldErrors} langLabels={common.langs} />
          <NumberField name="sort_order" label={labels.sortOrder} state={state} fallback={item?.sort_order ?? 0} min={0} max={999} />
        </>
      )}
    </EditorForm>
  );
}

// --- Location ----------------------------------------------------------------
export function LocationForm(props: {
  locale: string;
  item?: Location;
  cancelHref?: string;
  common: CommonLabels;
  labels: Record<"name" | "type" | "city" | "address" | "pickupFee" | "returnFee" | "active" | "sortOrder", string> & {
    types: Record<string, string>;
  };
}) {
  const { item, labels, common } = props;
  return (
    <EditorForm action={saveLocationAction} locale={props.locale} id={item?.id} cancelHref={props.cancelHref} common={common}>
      {(state) => (
        <>
          <I18nInputs name="name" label={labels.name} defaultValue={item?.name} values={state.values} errors={state.fieldErrors} langLabels={common.langs} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="type" label={labels.type}>
              <Select id="type" name="type" defaultValue={pick(state, "type", item?.type ?? "agency")}>
                {LOCATION_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {labels.types[x]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="city" label={labels.city} error={state.fieldErrors?.city}>
              <Input id="city" name="city" defaultValue={pick(state, "city", item?.city)} aria-invalid={!!state.fieldErrors?.city} />
            </Field>
          </div>
          <I18nInputs
            name="address"
            label={labels.address}
            required={false}
            defaultValue={item?.address as I18nText | null}
            values={state.values}
            errors={state.fieldErrors}
            langLabels={common.langs}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberField name="pickup_fee_mad" label={labels.pickupFee} state={state} fallback={item?.pickup_fee_mad ?? 0} min={0} step="0.01" />
            <NumberField name="return_fee_mad" label={labels.returnFee} state={state} fallback={item?.return_fee_mad ?? 0} min={0} step="0.01" />
            <NumberField name="sort_order" label={labels.sortOrder} state={state} fallback={item?.sort_order ?? 0} min={0} max={999} />
          </div>
          <CheckboxField name="is_active" label={labels.active} defaultChecked={checkedOf(state, "is_active", item?.is_active ?? true)} />
        </>
      )}
    </EditorForm>
  );
}

// --- Extra -------------------------------------------------------------------
export function ExtraForm(props: {
  locale: string;
  item?: Extra;
  cancelHref?: string;
  common: CommonLabels;
  labels: Record<"name" | "description" | "price" | "pricing" | "maxQty" | "active" | "sortOrder", string> & {
    pricingTypes: Record<string, string>;
  };
}) {
  const { item, labels, common } = props;
  return (
    <EditorForm action={saveExtraAction} locale={props.locale} id={item?.id} cancelHref={props.cancelHref} common={common}>
      {(state) => (
        <>
          <I18nInputs name="name" label={labels.name} defaultValue={item?.name} values={state.values} errors={state.fieldErrors} langLabels={common.langs} />
          <I18nInputs
            name="description"
            label={labels.description}
            required={false}
            defaultValue={item?.description}
            values={state.values}
            errors={state.fieldErrors}
            langLabels={common.langs}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumberField name="price_mad" label={labels.price} state={state} fallback={item?.price_mad ?? ""} min={0} step="0.01" />
            <Field id="pricing" label={labels.pricing}>
              <Select id="pricing" name="pricing" defaultValue={pick(state, "pricing", item?.pricing ?? "per_day")}>
                {EXTRA_PRICING.map((x) => (
                  <option key={x} value={x}>
                    {labels.pricingTypes[x]}
                  </option>
                ))}
              </Select>
            </Field>
            <NumberField name="max_quantity" label={labels.maxQty} state={state} fallback={item?.max_quantity ?? 1} min={1} max={10} />
            <NumberField name="sort_order" label={labels.sortOrder} state={state} fallback={item?.sort_order ?? 0} min={0} max={999} />
          </div>
          <CheckboxField name="is_active" label={labels.active} defaultChecked={checkedOf(state, "is_active", item?.is_active ?? true)} />
        </>
      )}
    </EditorForm>
  );
}

// --- Season ------------------------------------------------------------------
export type SeasonFormItem = {
  id: string;
  name: string;
  category_id: string | null;
  vehicle_id: string | null;
  from: string;
  to: string;
  adjustment_percent: number | null;
  daily_rate_mad: number | null;
  min_days: number;
};

export function SeasonForm(props: {
  locale: string;
  item?: SeasonFormItem;
  cancelHref?: string;
  common: CommonLabels;
  categories: { id: string; label: string }[];
  vehicles: { id: string; label: string }[];
  labels: Record<
    | "seasonName" | "appliesTo" | "category" | "vehicle" | "chooseCategory" | "chooseVehicle" | "from" | "to"
    | "mode" | "percent" | "fixed" | "adjustment" | "adjustmentHint" | "dailyRate" | "minDays",
    string
  >;
}) {
  const { item, labels, common } = props;
  const [target, setTarget] = useState<"category" | "vehicle">(item?.vehicle_id ? "vehicle" : "category");
  const [mode, setMode] = useState<"percent" | "fixed">(item?.daily_rate_mad ? "fixed" : "percent");

  return (
    <EditorForm action={saveSeasonAction} locale={props.locale} id={item?.id} cancelHref={props.cancelHref} common={common}>
      {(state) => {
        const err = state.fieldErrors ?? {};
        return (
          <>
            <Field id="name" label={labels.seasonName} error={err.name}>
              <Input id="name" name="name" defaultValue={pick(state, "name", item?.name)} aria-invalid={!!err.name} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="target" label={labels.appliesTo}>
                <Select id="target" name="target" value={target} onChange={(e) => setTarget(e.target.value as typeof target)}>
                  <option value="category">{labels.category}</option>
                  <option value="vehicle">{labels.vehicle}</option>
                </Select>
              </Field>
              {target === "category" ? (
                <Field id="category_id" label={labels.chooseCategory} error={err.category_id}>
                  <Select id="category_id" name="category_id" defaultValue={pick(state, "category_id", item?.category_id ?? props.categories[0]?.id)}>
                    {props.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <Field id="vehicle_id" label={labels.chooseVehicle} error={err.vehicle_id}>
                  <Select id="vehicle_id" name="vehicle_id" defaultValue={pick(state, "vehicle_id", item?.vehicle_id ?? props.vehicles[0]?.id)}>
                    {props.vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="starts_on" label={labels.from} error={err.starts_on}>
                <Input id="starts_on" name="starts_on" type="date" dir="ltr" defaultValue={pick(state, "starts_on", item?.from)} aria-invalid={!!err.starts_on} />
              </Field>
              <Field id="ends_on" label={labels.to} error={err.ends_on}>
                <Input id="ends_on" name="ends_on" type="date" dir="ltr" defaultValue={pick(state, "ends_on", item?.to)} aria-invalid={!!err.ends_on} />
              </Field>
              <NumberField name="min_days" label={labels.minDays} state={state} fallback={item?.min_days ?? 1} min={1} max={60} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="mode" label={labels.mode}>
                <Select id="mode" name="mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
                  <option value="percent">{labels.percent}</option>
                  <option value="fixed">{labels.fixed}</option>
                </Select>
              </Field>
              {mode === "percent" ? (
                <NumberField
                  name="adjustment_percent"
                  label={labels.adjustment}
                  hint={labels.adjustmentHint}
                  state={state}
                  fallback={item?.adjustment_percent ?? ""}
                  min={-90}
                  max={300}
                  step="0.01"
                />
              ) : (
                <NumberField name="daily_rate_mad" label={labels.dailyRate} state={state} fallback={item?.daily_rate_mad ?? ""} min={1} step="0.01" />
              )}
            </div>
          </>
        );
      }}
    </EditorForm>
  );
}

// --- Discount ----------------------------------------------------------------
export function DiscountForm(props: {
  locale: string;
  common: CommonLabels;
  labels: { minDays: string; percent: string; add: string };
}) {
  const [state, formAction] = useActionState(saveDiscountAction, initialActionState);
  const err = state.fieldErrors ?? {};
  return (
    <form key={formKey(state)} action={formAction} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="locale" value={props.locale} />
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
        <Field id="min_days" label={props.labels.minDays} error={err.min_days}>
          <Input id="min_days" name="min_days" type="number" dir="ltr" min={2} max={365} defaultValue={state.values?.min_days} aria-invalid={!!err.min_days} />
        </Field>
        <Field id="percent" label={props.labels.percent} error={err.percent}>
          <Input id="percent" name="percent" type="number" dir="ltr" min={1} max={90} step="0.5" defaultValue={state.values?.percent} aria-invalid={!!err.percent} />
        </Field>
        <SubmitButton pendingLabel={props.common.saving}>{props.labels.add}</SubmitButton>
      </div>
    </form>
  );
}
