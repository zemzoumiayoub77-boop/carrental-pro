import "server-only";
import Link from "next/link";
import type { Metadata } from "next";
import { FileWarning } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { formatDate, localized } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { getCompany } from "@/features/public/queries";
import { fillPlaceholders, LEGAL_DOCS, LEGAL_ORDER, type LegalContent, type LegalDocId } from "./documents";
import { fr } from "./content.fr";
import { en } from "./content.en";
import { ar } from "./content.ar";

const CONTENT: Record<Locale, LegalContent> = { fr, en, ar };

async function placeholders(locale: Locale) {
  const c = await getCompany();
  return {
    company: c.name,
    address: localized(c.address, locale),
    city: c.city,
    email: c.email,
    phone: formatPhone(c.phone),
    whatsapp: formatPhone(c.whatsapp),
  };
}

export async function legalMetadata(id: LegalDocId): Promise<Metadata> {
  const locale = await getLocale();
  const doc = CONTENT[locale][id];
  const values = await placeholders(locale);
  const path = LEGAL_DOCS[id].path;
  return {
    title: doc.title,
    description: fillPlaceholders(doc.metaDescription, values),
    alternates: {
      canonical: `/${locale}${path}`,
      languages: { fr: `/fr${path}`, ar: `/ar${path}`, en: `/en${path}`, "x-default": `/fr${path}` },
    },
  };
}

/** A legal document: draft banner while not approved, version, history. */
export async function LegalPage({ id }: { id: LegalDocId }) {
  const locale = await getLocale();
  const t = await getT();
  const meta = LEGAL_DOCS[id];
  const doc = CONTENT[locale][id];
  const values = await placeholders(locale);
  const fill = (s: string) => fillPlaceholders(s, values);
  const date = (iso: string) => formatDate(`${iso}T12:00:00Z`, locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      {meta.status === "draft" && (
        <aside role="note" className="mb-8 flex gap-3 rounded-[var(--radius-card)] border-2 border-gold-500 bg-gold-50 p-4 text-sm text-ink">
          <FileWarning aria-hidden className="mt-0.5 size-5 shrink-0 text-gold-700" />
          <div>
            <p className="font-semibold">{t("legal.draftTitle")}</p>
            <p className="mt-1 text-slate-700">{t("legal.draftText")}</p>
          </div>
        </aside>
      )}

      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{doc.title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {t("legal.version", { version: meta.version })} · {t("legal.updated", { date: date(meta.updated) })}
      </p>
      {locale !== "fr" && <p className="mt-1 text-xs text-muted">{t("legal.translationNote")}</p>}
      {doc.intro && <p className="mt-6 leading-relaxed text-slate-700">{fill(doc.intro)}</p>}

      <div className="mt-8 space-y-7">
        {doc.sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-lg font-semibold text-slate-900">{s.title}</h2>
            {s.paragraphs.map((p, i) => (
              <p key={i} className="mt-2 leading-relaxed text-slate-700">
                {fill(p)}
              </p>
            ))}
          </section>
        ))}
      </div>

      <section className="mt-12 border-t border-slate-200 pt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">{t("legal.history")}</h2>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
          {[...meta.history].reverse().map((h) => (
            <li key={h.version}>
              <bdi dir="ltr" className="font-medium text-ink">{h.version}</bdi> · {date(h.date)}
              {locale === "fr" && <> · {h.note}</>}
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label={t("legal.otherDocs")} className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {LEGAL_ORDER.filter((d) => d !== id).map((d) => (
          <Link key={d} href={`/${locale}${LEGAL_DOCS[d].path}`} className="font-medium text-gold-700 hover:underline">
            {t(`legal.links.${d}`)}
          </Link>
        ))}
      </nav>
    </article>
  );
}
