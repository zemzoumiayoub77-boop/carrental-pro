import { Mail, MapPin, Phone } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatMoney, localized, whatsappLink } from "@/lib/format";
import { getCompany, getPublicLocations } from "@/features/public/queries";
import { pageMetadata } from "@/features/public/page-meta";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

export const generateMetadata = () => pageMetadata("/contact", "contact.title", "contact.metaDescription");

export default async function ContactPage() {
  const locale = await getLocale();
  const t = await getT();
  const [company, locations] = await Promise.all([getCompany(), getPublicLocations()]);
  const address = localized(company.address, locale);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${company.address.fr}`)}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t("contact.title")}</h1>
      <p className="mt-3 text-lg text-slate-600">{t("contact.lead")}</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <a
          href={whatsappLink(company.whatsapp, t("whatsapp.defaultMessage"))}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-4 rounded-[var(--radius-card)] border-2 border-whatsapp/40 bg-white p-5 hover:border-whatsapp"
        >
          <span className="grid size-12 place-items-center rounded-full bg-whatsapp text-white">
            <WhatsAppIcon className="size-6" />
          </span>
          <span>
            <span className="block font-semibold text-slate-900">{t("contact.whatsapp")}</span>
            <bdi dir="ltr" className="text-slate-600">{company.whatsapp}</bdi>
          </span>
        </a>
        <a href={`tel:${company.phone}`} className="flex items-center gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 hover:border-gold-300">
          <span className="grid size-12 place-items-center rounded-full bg-gold-50 text-gold-700">
            <Phone aria-hidden className="size-5" />
          </span>
          <span>
            <span className="block font-semibold text-slate-900">{t("contact.phone")}</span>
            <bdi dir="ltr" className="text-slate-600">{company.phone}</bdi>
          </span>
        </a>
        <a href={`mailto:${company.email}`} className="flex items-center gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 hover:border-gold-300">
          <span className="grid size-12 place-items-center rounded-full bg-gold-50 text-gold-700">
            <Mail aria-hidden className="size-5" />
          </span>
          <span>
            <span className="block font-semibold text-slate-900">{t("contact.email")}</span>
            <span className="text-slate-600">{company.email}</span>
          </span>
        </a>
        <div className="flex items-start gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gold-50 text-gold-700">
            <MapPin aria-hidden className="size-5" />
          </span>
          <span>
            <span className="block font-semibold text-slate-900">{t("contact.address")}</span>
            <span className="text-slate-600">{address}</span>
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm font-medium text-gold-700 hover:underline">
              {t("contact.openMap")}
            </a>
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-1 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">{t("footer.hours")}</p>
        {company.hours.length > 0 ? (
          company.hours.map((line, i) => <p key={i}>{localized(line, locale)}</p>)
        ) : (
          <>
            <p>{t("footer.weekdays")}</p>
            <p>{t("footer.sunday")}</p>
            <p>{t("footer.airport")}</p>
          </>
        )}
      </div>

      {locations.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-slate-900">{t("contact.locationsTitle")}</h2>
          <ul className="mt-5 divide-y divide-slate-100 rounded-[var(--radius-card)] border border-slate-200 bg-white">
            {locations.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                <div>
                  <p className="font-medium text-slate-900">{localized(l.name, locale)}</p>
                  <p className="text-sm text-slate-600">
                    {t(`fleet.locations.types.${l.type}`)} · {l.city}
                  </p>
                </div>
                <span className="text-sm font-medium text-slate-700">
                  {l.pickup_fee_mad === 0 ? t("contact.free") : t("contact.fee", { amount: formatMoney(l.pickup_fee_mad, locale) })}
                </span>
              </li>
            ))}
          </ul>
          <a
            href={whatsappLink(company.whatsapp, t("whatsapp.defaultMessage"))}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "whatsapp", size: "lg", className: "mt-6" })}
          >
            <WhatsAppIcon />
            {t("home.ctaWhatsapp")}
          </a>
        </section>
      )}
    </div>
  );
}
