import { BadgeCheck, Clock3, ShieldCheck } from "lucide-react";
import { getT } from "@/i18n/server";
import { pageMetadata } from "@/features/public/page-meta";

export const generateMetadata = () => pageMetadata("/about", "about.title", "about.metaDescription");

export default async function AboutPage() {
  const t = await getT();
  const values = [
    { Icon: BadgeCheck, title: t("about.v1Title"), text: t("about.v1Text") },
    { Icon: ShieldCheck, title: t("about.v2Title"), text: t("about.v2Text") },
    { Icon: Clock3, title: t("about.v3Title"), text: t("about.v3Text") },
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t("about.title")}</h1>
      <p className="mt-4 text-xl text-slate-700 text-pretty">{t("about.lead")}</p>
      <div className="mt-6 space-y-4 leading-relaxed text-slate-700">
        <p>{t("about.p1")}</p>
        <p>{t("about.p2")}</p>
      </div>
      <h2 className="mt-12 text-2xl font-bold text-slate-900">{t("about.valuesTitle")}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-3">
        {values.map(({ Icon, title, text }) => (
          <div key={title} className="rounded-[var(--radius-card)] border border-slate-200 p-6">
            <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon aria-hidden className="size-5" />
            </span>
            <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
            <p className="mt-1.5 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
