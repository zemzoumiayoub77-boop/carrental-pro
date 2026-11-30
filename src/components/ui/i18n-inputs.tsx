import { Field, Input, Textarea } from "./form";
import type { I18nText } from "@/types/database";

/**
 * One translated value = three inputs (French required, Arabic in RTL, English).
 * Field names: `${name}_fr`, `${name}_ar`, `${name}_en`.
 */
export function I18nInputs({
  name,
  label,
  defaultValue,
  values,
  errors,
  multiline = false,
  required = true,
  disabled,
  langLabels,
}: {
  name: string;
  label: string;
  defaultValue?: I18nText | null;
  values?: Record<string, string>;
  errors?: Record<string, string>;
  multiline?: boolean;
  required?: boolean;
  disabled?: boolean;
  langLabels: { fr: string; ar: string; en: string };
}) {
  const langs = [
    { code: "fr" as const, dir: "ltr" as const },
    { code: "ar" as const, dir: "rtl" as const },
    { code: "en" as const, dir: "ltr" as const },
  ];
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-semibold text-slate-900">{label}</legend>
      <div className={multiline ? "grid gap-3" : "grid gap-3 md:grid-cols-3"}>
        {langs.map(({ code, dir }) => {
          const id = `${name}_${code}`;
          const value = values?.[id] ?? defaultValue?.[code] ?? "";
          const fieldLabel = `${langLabels[code]}${code === "fr" && required ? " *" : ""}`;
          return (
            <Field key={code} id={id} label={fieldLabel} error={errors?.[id]}>
              {multiline ? (
                <Textarea
                  id={id}
                  name={id}
                  dir={dir}
                  lang={code}
                  defaultValue={value}
                  rows={3}
                  aria-invalid={!!errors?.[id]}
                />
              ) : (
                <Input
                  id={id}
                  name={id}
                  dir={dir}
                  lang={code}
                  defaultValue={value}
                  required={code === "fr" && required}
                  aria-invalid={!!errors?.[id]}
                />
              )}
            </Field>
          );
        })}
      </div>
    </fieldset>
  );
}
