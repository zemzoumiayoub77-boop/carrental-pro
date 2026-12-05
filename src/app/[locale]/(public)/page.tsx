import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ReviewsSection } from "@/features/reviews/components/reviews-section";
import { ArrowRight, BadgeCheck, Building2, Hotel, MapPin, MessageCircle, Plane, TrainFront } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatMoney, localized, whatsappLink } from "@/lib/format";
import { getCompany, getFleetStatus, getPublicCategories, getPublicLocations, getPublicVehicles } from "@/features/public/queries";
import { VehicleCard } from "@/features/public/components/vehicle-card";
import { SearchForm } from "@/features/public/components/search-form";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import { JsonLd } from "@/components/shared/json-ld";
import { SITE_URL } from "@/lib/site-url";

const locationIcon = { airport: Plane, train_station: TrainFront, hotel_delivery: Hotel, agency: Building2, city: MapPin } as const;

/** Drop a real photo at public/brand/hero.jpg and the hero uses it automatically. */
const HERO_PHOTO = existsSync(join(process.cwd(), "public", "brand", "hero.jpg")) ? "/brand/hero.jpg" : null;

function SectionTitle({ eyebrow, title, light = false }: { eyebrow?: string; title: string; light?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {eyebrow && <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-600">{eyebrow}</span>}
      <h2 className={`text-3xl font-semibold tracking-tight sm:text-4xl ${light ? "text-white" : "text-ink"}`}>{title}</h2>
      <span aria-hidden className="gold-rule" />
    </div>
  );
}

export default async function HomePage() {
  const locale = await getLocale();
  const t = await getT();
  const [company, vehicles, categories, locations, status] = await Promise.all([
    getCompany(),
    getPublicVehicles(),
    getPublicCategories(),
    getPublicLocations(),
    getFleetStatus(),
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
  const site = SITE_URL;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AutoRental",
          name: company.name,
          url: `${site}/${locale}`,
          logo: `${site}/brand/hidaya-logo-gold.png`,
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

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-ink text-white">
        {HERO_PHOTO ? (
          <>
            <Image src={HERO_PHOTO} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-ink via-ink/85 to-ink/30 rtl:bg-linear-to-l" />
          </>
        ) : (
          <>
            <div
              aria-hidden
              className="absolute inset-0 -z-20 bg-[radial-gradient(50rem_28rem_at_80%_20%,rgb(198_161_91/0.18),transparent),radial-gradient(40rem_24rem_at_10%_110%,rgb(198_161_91/0.10),transparent)]"
            />
            <Image
              src="/brand/hidaya-mark.png"
              alt=""
              width={1301}
              height={1301}
              priority
              className="animate-mark pointer-events-none absolute -end-24 top-1/2 -z-10 hidden w-[44rem] max-w-none -translate-y-1/2 opacity-[0.16] lg:block rtl:-scale-x-100"
            />
          </>
        )}
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
          <div className="max-w-2xl">
            <p className="animate-rise text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">{t("home.eyebrow")}</p>
            <h1 className="mt-5 animate-rise text-4xl font-semibold leading-[1.05] tracking-tight text-balance [animation-delay:90ms] sm:text-6xl">
              {t("home.title")}
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-white/70 text-pretty [animation-delay:180ms]">
              {t("home.subtitle")}
            </p>
          </div>
          <div className="mt-10 max-w-5xl animate-rise [animation-delay:280ms]">
            <h2 className="sr-only">{t("home.searchTitle")}</h2>
            <SearchForm locale={locale} t={t} categories={categories} />
          </div>
        </div>
        <div aria-hidden className="animate-sweep h-px bg-linear-to-r from-transparent via-gold-500/60 to-transparent" />
      </section>

      {/* Featured cars */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle eyebrow={t("nav.fleet")} title={t("home.featuredTitle")} />
            <Link href={`/${locale}/fleet`} className="inline-flex items-center gap-2 text-sm font-semibold text-gold-700 hover:text-gold-600">
              {t("home.featuredAll")}
              <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
            </Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((v, i) => (
              <VehicleCard key={v.id} v={v} locale={locale} t={t} priority={i < 3} status={status[v.id]} />
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      {categories.length > 0 && (
        <section className="bg-mist">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <SectionTitle title={t("home.categoriesTitle")} />
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.map((c) => {
                const price = fromPrice(c.id);
                return (
                  <li key={c.id} className="reveal">
                    <Link
                      href={`/${locale}/fleet?category=${c.id}`}
                      className="group flex h-full flex-col gap-2 rounded-[var(--radius-card)] border border-transparent bg-white p-5 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-gold-300 hover:shadow-[var(--shadow-raised)]"
                    >
                      <span className="font-display text-lg font-semibold text-ink">{localized(c.name, locale)}</span>
                      {price !== null && (
                        <span className="text-sm text-muted">
                          {t("publicFleet.fromPrice", { price: "" }).trim()}{" "}
                          <span className="font-semibold text-gold-700 tabular">{formatMoney(price, locale)}</span>
                        </span>
                      )}
                      <ArrowRight aria-hidden className="mt-auto size-4 text-gold-500 transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Why us */}
      <section className="bg-ink text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionTitle title={t("home.trustTitle")} light />
          <div className="mt-10 grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-white/10 bg-white/10 sm:grid-cols-3">
            {reasons.map(({ Icon, title, text }) => (
              <div key={title} className="reveal group bg-ink p-8 transition-colors duration-500 hover:bg-ink-soft">
                <Icon
                  aria-hidden
                  className="size-7 text-gold-400 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:-translate-y-1 group-hover:scale-110"
                  strokeWidth={1.5}
                />
                <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer reviews: approved ones only, hidden until the first is published */}
      <Suspense fallback={null}>
        <ReviewsSection />
      </Suspense>

      {/* Steps + locations */}
      <section className="mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <SectionTitle title={t("home.stepsTitle")} />
          <ol className="mt-10 flex flex-col gap-4">
            {[t("home.step1"), t("home.step2"), t("home.step3")].map((step, i) => (
              <li
                key={step}
                className="reveal flex items-center gap-5 rounded-[var(--radius-card)] border border-slate-200 p-5 transition-all duration-300 hover:border-gold-300 hover:shadow-[var(--shadow-card)]"
              >
                <span className="font-display text-3xl font-semibold text-gold-500 tabular">0{i + 1}</span>
                <p className="font-medium text-ink">{step}</p>
              </li>
            ))}
          </ol>
        </div>
        {locations.length > 0 && (
          <div>
            <SectionTitle title={t("home.locationsTitle")} />
            <ul className="reveal mt-10 flex flex-col divide-y divide-slate-200 overflow-hidden rounded-[var(--radius-card)] border border-slate-200">
              {locations.map((l) => {
                const Icon = locationIcon[l.type];
                return (
                  <li key={l.id} className="flex items-center gap-4 p-4 transition-colors hover:bg-gold-50/60">
                    <Icon aria-hidden className="size-5 shrink-0 text-gold-600" strokeWidth={1.5} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink">{localized(l.name, locale)}</p>
                      <p className="text-sm text-muted">{l.city}</p>
                    </div>
                    <span className="text-sm font-medium text-ink tabular">
                      {l.pickup_fee_mad === 0 ? t("contact.free") : formatMoney(l.pickup_fee_mad, locale)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="reveal relative overflow-hidden rounded-[var(--radius-dialog)] border border-gold-500/30 bg-ink p-8 text-white sm:p-12">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(30rem_16rem_at_100%_0%,rgb(198_161_91/0.22),transparent)]" />
          <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold sm:text-3xl">{t("home.ctaTitle")}</h2>
              <p className="mt-2 text-white/65">{t("home.ctaText")}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={`/${locale}/fleet`} className={buttonVariants({ size: "lg", className: "sheen" })}>
                {t("home.ctaFleet")}
              </Link>
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg", variant: "outlineLight" })}
              >
                <WhatsAppIcon />
                {t("home.ctaWhatsapp")}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
