import { BadgeCheck, MessageCircle, Plane } from "lucide-react";
import { getT } from "@/i18n/server";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

export default async function HomePage() {
  const t = await getT();
  const wa = whatsappLink(site.whatsapp, t("whatsapp.defaultMessage"));

  const reasons = [
    { Icon: BadgeCheck, title: t("home.trust1Title"), text: t("home.trust1Text") },
    { Icon: Plane, title: t("home.trust2Title"), text: t("home.trust2Text") },
    { Icon: MessageCircle, title: t("home.trust3Title"), text: t("home.trust3Text") },
  ];
  const steps = [t("home.step1"), t("home.step2"), t("home.step3")];

  return (
    <>
      <section className="relative overflow-hidden bg-brand-950 text-white">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,rgb(61_83_214/0.55),transparent),radial-gradient(40rem_20rem_at_0%_110%,rgb(224_120_47/0.35),transparent)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <p className="mb-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-accent-200 ring-1 ring-white/15">
            {t("home.eyebrow")}
          </p>
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-balance sm:text-5xl">
            {t("home.title")}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-300 text-pretty">{t("home.subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "lg" })}>
              <WhatsAppIcon />
              {t("home.ctaWhatsapp")}
            </a>
          </div>
        </div>
      </section>

      <section id="why" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("home.trustTitle")}</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {reasons.map(({ Icon, title, text }) => (
            <div key={title} className="rounded-[var(--radius-card)] border border-slate-200 p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Icon aria-hidden className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("home.stepsTitle")}</h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step} className="flex items-start gap-4 rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-card)]">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-500 font-bold text-white tabular">
                  {i + 1}
                </span>
                <p className="pt-1.5 font-medium text-slate-800">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
