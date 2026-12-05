"use client";

import { useActionState, useMemo } from "react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import type { CompanySettings, I18nText } from "@/types/database";
import { Alert, Field, Input, Textarea } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { I18nInputs } from "@/components/ui/i18n-inputs";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveSettingsAction } from "../actions";
import { HOURS_LINES } from "../schemas";

export function SettingsForm({
  locale,
  messages,
  settings,
  images,
}: {
  locale: string;
  messages: Partial<Messages>;
  settings: CompanySettings;
  /** Logo and stamp tiles (rendered above the form fields). */
  images?: React.ReactNode;
}) {
  const t = useMemo(() => createTranslator(messages as Messages), [messages]);
  const [state, action] = useActionState(saveSettingsAction, initialActionState);
  const v = state.values;
  const err = state.fieldErrors ?? {};
  const langLabels = { fr: t("form.langFr"), ar: t("form.langAr"), en: t("form.langEn") };
  const social = settings.social_links ?? {};
  const hours: I18nText[] = settings.opening_hours?.lines ?? [];

  const text = (
    name: keyof CompanySettings | "instagram" | "facebook" | "tiktok",
    label: string,
    opts: { type?: string; dir?: "ltr"; hint?: string; value?: string | number; inputMode?: "numeric" | "decimal"; step?: string } = {},
  ) => (
    <Field id={name} label={label} error={err[name]} hint={opts.hint}>
      <Input
        id={name}
        name={name}
        type={opts.type ?? "text"}
        dir={opts.dir}
        inputMode={opts.inputMode}
        step={opts.step}
        defaultValue={v?.[name] ?? String(opts.value ?? settings[name as keyof CompanySettings] ?? "")}
        aria-invalid={!!err[name]}
      />
    </Field>
  );

  return (
    <form key={`${settings.updated_at}:${formKey(state)}`} action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.sections.company")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {text("company_name", t("settings.fields.name"))}
            {text("email", t("settings.fields.email"), { type: "email", dir: "ltr" })}
            {text("phone", t("settings.fields.phone"), { type: "tel", dir: "ltr", hint: t("settings.hints.phone") })}
            {text("whatsapp_number", t("settings.fields.whatsapp"), { type: "tel", dir: "ltr", hint: t("settings.hints.phone") })}
            {text("city", t("settings.fields.city"))}
          </div>
          <I18nInputs name="address" label={t("settings.fields.address")} defaultValue={settings.address} values={v} errors={err} langLabels={langLabels} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.sections.legal")}</CardTitle>
          <p className="text-sm text-muted">{t("settings.hints.legal")}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {images}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {text("legal_rc", t("settings.fields.rc"), { dir: "ltr" })}
            {text("legal_ice", t("settings.fields.ice"), { dir: "ltr" })}
            {text("legal_if", t("settings.fields.if"), { dir: "ltr" })}
            {text("legal_patente", t("settings.fields.patente"), { dir: "ltr" })}
            {text("contract_prefix", t("settings.fields.contractPrefix"), { dir: "ltr", hint: t("settings.hints.contractPrefix") })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.sections.terms")}</CardTitle>
          <p className="text-sm text-muted">{t("settings.hints.terms")}</p>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          <Field id="contract_terms_fr" label={t("settings.fields.termsFr")} error={err.contract_terms_fr}>
            <Textarea
              id="contract_terms_fr"
              name="contract_terms_fr"
              rows={12}
              defaultValue={v?.contract_terms_fr ?? settings.contract_terms?.fr ?? ""}
            />
          </Field>
          <Field id="contract_terms_ar" label={t("settings.fields.termsAr")} error={err.contract_terms_ar}>
            <Textarea
              id="contract_terms_ar"
              name="contract_terms_ar"
              dir="rtl"
              lang="ar"
              rows={12}
              defaultValue={v?.contract_terms_ar ?? settings.contract_terms?.ar ?? ""}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.sections.social")}</CardTitle>
          <p className="text-sm text-muted">{t("settings.hints.social")}</p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {(["instagram", "facebook", "tiktok"] as const).map((n) =>
            text(n, t(`settings.fields.${n}`), { type: "url", dir: "ltr", value: social[n] ?? "" }),
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.sections.hours")}</CardTitle>
          <p className="text-sm text-muted">{t("settings.hints.hours")}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {Array.from({ length: HOURS_LINES }, (_, i) => (
            <I18nInputs
              key={i}
              name={`hours${i + 1}`}
              label={t("settings.fields.hoursLine", { n: i + 1 })}
              defaultValue={hours[i] ?? null}
              values={v}
              errors={err}
              required={false}
              langLabels={langLabels}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.sections.rules")}</CardTitle>
          <p className="text-sm text-muted">{t("settings.hints.rules")}</p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {text("min_rental_days", t("settings.fields.minDays"), { type: "number", dir: "ltr", inputMode: "numeric" })}
          {text("max_rental_days", t("settings.fields.maxDays"), { type: "number", dir: "ltr", inputMode: "numeric" })}
          {text("min_notice_hours", t("settings.fields.notice"), { type: "number", dir: "ltr", inputMode: "numeric" })}
          {text("buffer_minutes", t("settings.fields.buffer"), { type: "number", dir: "ltr", inputMode: "numeric" })}
          {text("max_pending_per_customer", t("settings.fields.maxPending"), { type: "number", dir: "ltr", inputMode: "numeric" })}
          {text("default_deposit_mad", t("settings.fields.deposit"), { type: "number", dir: "ltr", inputMode: "decimal", step: "0.01" })}
        </CardContent>
      </Card>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex justify-end border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:bottom-0">
        <SubmitButton pendingLabel={t("form.saving")}>{t("form.save")}</SubmitButton>
      </div>
    </form>
  );
}
