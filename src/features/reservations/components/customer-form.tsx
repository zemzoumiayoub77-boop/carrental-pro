"use client";

import { useActionState, useMemo } from "react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState } from "@/lib/form";
import type { Customer } from "@/types/database";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveCustomerAction } from "../actions";

export function CustomerForm({ locale, messages, customer }: { locale: string; messages: Partial<Messages>; customer: Customer }) {
  const t = useMemo(() => createTranslator(messages as Messages), [messages]);
  const [state, action] = useActionState(saveCustomerAction, initialActionState);
  const v = state.values;
  const err = state.fieldErrors ?? {};
  const val = (k: keyof Customer) => v?.[k] ?? String(customer[k] ?? "");
  const text = (name: keyof Customer, label: string, opts: { type?: string; dir?: "ltr" } = {}) => (
    <Field id={name} label={label} error={err[name]}>
      <Input id={name} name={name} type={opts.type ?? "text"} dir={opts.dir} defaultValue={val(name)} aria-invalid={!!err[name]} />
    </Field>
  );

  return (
    <form key={`${formKey(state)}:${customer.updated_at}`} action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={customer.id} />
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t("customers.sections.contact")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {text("full_name", t("customers.fields.fullName"))}
          {text("phone", t("customers.fields.phone"), { type: "tel", dir: "ltr" })}
          {text("whatsapp", t("customers.fields.whatsapp"), { type: "tel", dir: "ltr" })}
          {text("email", t("customers.fields.email"), { type: "email", dir: "ltr" })}
          {text("address", t("customers.fields.address"))}
          {text("city", t("customers.fields.city"))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("customers.sections.identity")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {text("date_of_birth", t("customers.fields.dob"), { type: "date", dir: "ltr" })}
          {text("nationality", t("customers.fields.nationality"))}
          <Field id="id_document_type" label={t("customers.fields.docType")}>
            <Select id="id_document_type" name="id_document_type" defaultValue={val("id_document_type")}>
              <option value="">—</option>
              {(["national_id", "passport", "driver_license", "other"] as const).map((d) => (
                <option key={d} value={d}>
                  {t(`customers.docTypes.${d}`)}
                </option>
              ))}
            </Select>
          </Field>
          {text("id_document_number", t("customers.fields.docNumber"), { dir: "ltr" })}
          {text("driver_license_number", t("customers.fields.license"), { dir: "ltr" })}
          {text("license_issued_on", t("customers.fields.licenseDate"), { type: "date", dir: "ltr" })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("customers.sections.notes")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Field id="notes" label={t("customers.fields.notes")}>
            <Textarea id="notes" name="notes" rows={4} defaultValue={val("notes")} />
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <SubmitButton pendingLabel={t("form.saving")}>{t("form.save")}</SubmitButton>
      </div>
    </form>
  );
}
