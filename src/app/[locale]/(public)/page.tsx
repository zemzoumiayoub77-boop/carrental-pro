import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Plane, TrainFront, Building2, Hotel } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatMoney, localized, whatsappLink } from "@/lib/format";
import { getCompany, getPublicCategories, getPublicLocations, getPublicVehicles } from "@/features/public/queries";
import { VehicleCard } from "@/features/public/components/vehicle-card";
import { SearchForm } from "@/features/public/components/search-form";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import { JsonLd } from "@/components/shared/json-ld";

const locationIcon = { airport: Plane, train_station: TrainFront, hotel_delivery: Hotel, agency: Building2, city: MapPin } as const;

export default async function HomePage() {
  const locale = await getLocale();
  const t = await getT();
  const [company, vehicles, categories, locations] = await Promise.all([
    getCompany(),
    getPublicVehicles(),
    getPublicCategories(),
    getPublicLocations(),
  ]);
  const wa = whatsappLink(company.whatsapp, t("whatsapp.defaultMessage"));
  const bookable = vehicles.filter((v) => v.status === "active");
  const featured = [...bookable.filter((v) => v.featured), ...bookable.filter((v) => !v.featured)].slice(0, 6);
  const fromPrice = (categoryId: string) => {
    const prices = bookable.filter((v) => v.categoryId === categoryId).map((v) => v.dailyRate);
    return prices.length ? Math.min(...prices) : null;
  };

  const reasons = [
    { Icon: BadgeCheck, title: t("home.trust1Title"), text: t("home.trust1Text") },
    { Icon: Plane, title: t("home.trust2Title"), text: t("home.trust2Text") },
    { Icon: MessageCircle, title: t("home.trust3Title"), text: t("home.trust3Text") },
  ];
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AutoRental",
          name: company.name,
          url: `${site}/${locale}`,
          telephone: company.phone,
          email: company.email,
          address: {
            "@type": "PostalAddress",
            streetAddress: localized(company.address, locale),
            addressLocality: company.city,
            addressCountry: "MA",
          },
          priceRange: bookable.length
            ? `${Math.min(...bookable.map((v) => v.dailyRate))}–${Math.max(...bookable.map((v) => v.dailyRate))} MAD`
            : undefined,
          sameAs: Object.values(company.social).filter(Boolean),
        }}
      />

      <section className="relative overflow-hidden bg-brand-950 text-white">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,rgb(61_83_214/0.55),transparent),radial-gradient(40rem_20rem_at_0%_110%,rgb(224_120_47/0.35),transparent)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-16 sm:pb-20 sm:pt-24">
          <p className="mb-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-accent-200 ring-1 ring-white/15">
            {t("home.eyebrow")}
          </p>
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-balance sm:text-5xl">{t("home.title")}</h1>
          <p className="mt-5 max-w-xl text-lg text-slate-300 text-pretty">{t("home.subtitle")}</p>
          <div className="mt-8 max-w-4xl">
            <h2 className="sr-only">{t("home.searchTitle")}</h2>
            <SearchForm locale={locale} t={t} categories={categories} />
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("home.featuredTitle")}</h2>
            <Link href={`/${locale}/fleet`} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline">
              {t("home.featuredAll")}
              <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
            </Link>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((v, i) => (
              <VehicleCard key={v.id} v={v} locale={locale} t={t} priority={i < 3} />
            ))}
          </div>
        </section>
      )}

      {categories.length > 0 && (
        <section className="bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("home.categoriesTitle")}</h2>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.map((c) => {
                const price = fromPrice(c.id);
                return (
                  <li key={c.id}>
                    <Link
                      href={`/${locale}/fleet?category=${c.id}`}
                      className="flex h-full flex-col gap-1 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 transition-colors hover:border-brand-300"
                    >
                      <span className="font-semibold text-slate-900">{localized(c.name, locale)}</span>
                      {price !== null && (
                        <span className="text-sm text-slate-600">
                          {t("publicFleet.fromPrice", { price: formatMoney(price, locale) })} {t("vehicle.perDay")}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-16">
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
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("home.stepsTitle")}</h2>
            <ol className="mt-8 flex flex-col gap-4">
              {[t("home.step1"), t("home.step2"), t("home.step3")].map((step, i) => (
                <li key={step} className="flex items-start gap-4 rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)]">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-500 font-bold text-white tabular">{i + 1}</span>
                  <p className="pt-1.5 font-medium text-slate-800">{step}</p>
                </li>
              ))}
            </ol>
          </div>
          {locations.length > 0 && (
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("home.locationsTitle")}</h2>
              <ul className="mt-8 flex flex-col gap-3">
                {locations.map((l) => {
                  const Icon = locationIcon[l.type];
                  return (
                    <li key={l.id} className="flex items-center gap-3 rounded-[var(--radius-card)] bg-white p-4 shadow-[var(--shadow-card)]">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                        <Icon aria-hidden className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{localized(l.name, locale)}</p>
                        <p className="text-sm text-slate-600">{l.city}</p>
                      </div>
                      <span className="text-sm font-medium text-slate-700 tabular">
                        {l.pickup_fee_mad === 0 ? t("contact.free") : formatMoney(l.pickup_fee_mad, locale)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-start gap-5 rounded-[var(--radius-dialog)] bg-brand-600 p-8 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <h2 className="text-2xl font-bold">{t("home.ctaTitle")}</h2>
            <p className="mt-2 text-brand-100">{t("home.ctaText")}</p>
          </div>
          <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "lg" })}>
            <WhatsAppIcon />
            {t("home.ctaWhatsapp")}
          </a>
        </div>
      </section>
    </>
  );
}
