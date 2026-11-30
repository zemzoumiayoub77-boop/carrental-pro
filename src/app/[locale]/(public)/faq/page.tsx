import { ChevronDown } from "lucide-react";
import { getT } from "@/i18n/server";
import { whatsappLink } from "@/lib/format";
import { getCompany } from "@/features/public/queries";
import { pageMetadata } from "@/features/public/page-meta";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import { JsonLd } from "@/components/shared/json-ld";

export const generateMetadata = () => pageMetadata("/faq", "faq.title", "faq.metaDescription");

const QUESTIONS = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9"] as const;

export default async function FaqPage() {
  const t = await getT();
  const company = await getCompany();
  const items = QUESTIONS.map((k) => ({ q: t(`faq.items.${k}.q`), a: t(`faq.items.${k}.a`) }));

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
        }}
      />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t("faq.title")}</h1>
      <p className="mt-3 text-slate-600">{t("faq.lead")}</p>
      <div className="mt-8 divide-y divide-slate-200 rounded-[var(--radius-card)] border border-slate-200 bg-white">
        {items.map((item) => (
          <details key={item.q} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
              {item.q}
              <ChevronDown aria-hidden className="size-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-3 leading-relaxed text-slate-700">{item.a}</p>
          </details>
        ))}
      </div>
      <a
        href={whatsappLink(company.whatsapp, t("whatsapp.defaultMessage"))}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: "whatsapp", size: "lg", className: "mt-8" })}
      >
        <WhatsAppIcon />
        {t("home.ctaWhatsapp")}
      </a>
    </div>
  );
}
