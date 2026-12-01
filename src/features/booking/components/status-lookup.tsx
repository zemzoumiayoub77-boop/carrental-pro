"use client";

import { useActionState } from "react";
import { Alert, Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { Turnstile } from "@/components/shared/turnstile";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import type { ReservationStatus } from "@/types/database";
import { lookupReservationAction, type LookupState } from "../actions";

export function StatusLookup({
  locale,
  labels,
  turnstileSiteKey,
}: {
  locale: Locale;
  turnstileSiteKey?: string;
  labels: {
    captchaUnavailable: string;
    reference: string;
    phone: string;
    submit: string;
    hello: string;
    vehicle: string;
    pickup: string;
    return: string;
    total: string;
    statuses: Record<ReservationStatus, string>;
    explain: Record<ReservationStatus, string>;
  };
}) {
  const [state, action] = useActionState(lookupReservationAction, {} as LookupState);
  const r = state.result;

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="grid gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
        <input type="hidden" name="locale" value={locale} />
        <Field id="reference" label={labels.reference}>
          <Input id="reference" name="reference" dir="ltr" placeholder="CRP-7K3QX9" autoCapitalize="characters" defaultValue={state.values?.reference} required />
        </Field>
        <Field id="phone" label={labels.phone}>
          <Input id="phone" name="phone" type="tel" dir="ltr" autoComplete="tel" defaultValue={state.values?.phone} required />
        </Field>
        <SubmitButton>{labels.submit}</SubmitButton>
        <div className="sm:col-span-3">
          <Turnstile siteKey={turnstileSiteKey} locale={locale} action="status_lookup" resetKey={state} unavailableText={labels.captchaUnavailable} />
        </div>
      </form>

      {state.error && <Alert>{state.error}</Alert>}

      {r && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5" aria-live="polite">
          <p className="text-slate-700">{labels.hello.replace("{name}", r.first_name)}</p>
          <div className="flex flex-wrap items-center gap-3">
            <strong className="text-lg tabular"><bdi dir="ltr">{r.reference}</bdi></strong>
            <StatusBadge status={r.status} label={labels.statuses[r.status]} />
          </div>
          <p className="text-sm text-slate-600">{labels.explain[r.status]}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-slate-500">{labels.vehicle}</dt>
            <dd className="font-medium">{r.vehicle}</dd>
            <dt className="text-slate-500">{labels.pickup}</dt>
            <dd>{formatDateTime(r.start_at, locale)}</dd>
            <dt className="text-slate-500">{labels.return}</dt>
            <dd>{formatDateTime(r.end_at, locale)}</dd>
            <dt className="text-slate-500">{labels.total}</dt>
            <dd className="font-semibold tabular">{formatMoney(Number(r.total_mad), locale)}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}
