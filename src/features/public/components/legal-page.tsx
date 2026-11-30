import "server-only";
import { getLocale, getT } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import type { MessageKey } from "@/i18n/translator";
import { LEGAL_UPDATED } from "../page-meta";

/** Renders a legal text stored in the dictionaries as numbered sections. */
export async function LegalPage({ doc, sections }: { doc: "terms" | "privacy"; sections: readonly string[] }) {
  const locale = await getLocale();
  const t = await getT();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t(`legal.${doc}.title`)}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {t("legal.updated", {
          date: formatDate(`${LEGAL_UPDATED}T12:00:00Z`, locale, { day: "numeric", month: "long", year: "numeric" }),
        })}
      </p>
      <div className="mt-8 space-y-7">
        {sections.map((s) => (
          <section key={s}>
            <h2 className="text-lg font-semibold text-slate-900">{t(`legal.${doc}.sections.${s}.title` as MessageKey)}</h2>
            <p className="mt-2 leading-relaxed text-slate-700">{t(`legal.${doc}.sections.${s}.body` as MessageKey)}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
