import { Search } from "lucide-react";
import type { Translator } from "@/i18n/translator";
import { Field, Input, Select } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import type { I18nText } from "@/types/database";
import { localized } from "@/lib/format";
import type { Locale } from "@/i18n/config";

/** Plain GET form to the fleet page — works without JavaScript, crawlable. */
export function SearchForm({
  locale,
  t,
  categories,
  defaults = {},
  compact = false,
}: {
  locale: Locale;
  t: Translator;
  categories: { id: string; name: I18nText }[];
  defaults?: { from?: string; to?: string; category?: string };
  compact?: boolean;
}) {
  return (
    <form
      action={`/${locale}/fleet`}
      method="get"
      className={
        compact
          ? "grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
          : "grid grid-cols-1 gap-3 rounded-[var(--radius-dialog)] bg-white p-4 text-slate-900 shadow-[var(--shadow-raised)] sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end sm:p-5"
      }
    >
      <Field id="from" label={t("home.from")}>
        <Input id="from" name="from" type="date" dir="ltr" defaultValue={defaults.from} required />
      </Field>
      <Field id="to" label={t("home.to")}>
        <Input id="to" name="to" type="date" dir="ltr" defaultValue={defaults.to} required />
      </Field>
      <Field id="category" label={t("home.category")}>
        <Select id="category" name="category" defaultValue={defaults.category ?? ""}>
          <option value="">{t("home.anyCategory")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {localized(c.name, locale)}
            </option>
          ))}
        </Select>
      </Field>
      <button type="submit" className={buttonVariants({ size: "lg", className: "h-11" })}>
        <Search aria-hidden />
        {compact ? t("publicFleet.apply") : t("home.search")}
      </button>
    </form>
  );
}
