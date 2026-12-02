import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarCheck, Check, Hotel, Info, MapPin, Plane, ShieldCheck, TrainFront, Wind } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, localized, whatsappLink } from "@/lib/format";
import { vehicleImageUrl } from "@/lib/storage";
import {
  getBusyRanges,
  getCompany,
  getDurationDiscounts,
  getPublicLocations,
  getPublicVehicle,
  getPublicVehicles,
} from "@/features/public/queries";
import { parseDateSearch } from "@/features/public/search";
import { getPublicExtras } from "@/features/booking/queries";
import { buildMonths } from "@/features/public/calendar";
import { Gallery } from "@/features/public/components/gallery";
import { AvailabilityCalendar } from "@/features/public/components/availability-calendar";
import { ShareButtons } from "@/features/public/components/share-buttons";
import { SpecChips, VehicleCard, vehicleName } from "@/features/public/components/vehicle-card";
import { buttonVariants } from "@/components/ui/button";
import { Alert } from "@/components/ui/form";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import { JsonLd } from "@/components/shared/json-ld";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const locationIcon = { airport: Plane, train_station: TrainFront, hotel_delivery: Hotel, agency: Building2, city: MapPin } as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/fleet/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const v = await getPublicVehicle(slug);
  if (!v) return {};
  const t = await getT();
  const name = `${vehicleName(v)} ${v.year}`;
  const description = `${localized(v.description, locale)} ${t("publicFleet.fromPrice", {
    price: formatMoney(v.dailyRate, locale),
  })} ${t("vehicle.perDay")}`;
  return {
    title: name,
    description,
    alternates: {
      canonical: `/${locale}/fleet/${slug}`,
      languages: { fr: `/fr/fleet/${slug}`, ar: `/ar/fleet/${slug}`, en: `/en/fleet/${slug}` },
    },
    openGraph: {
      title: name,
      description,
      images: v.images[0] ? [{ url: vehicleImageUrl(v.images[0]), alt: name }] : undefined,
    },
  };
}

export default function VehiclePage(props: PageProps<"/[locale]/fleet/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[70vh] max-w-6xl animate-pulse px-4 py-10" />}>
      <Vehicle {...props} />
    </Suspense>
  );
}

async function Vehicle({ params, searchParams }: PageProps<"/[locale]/fleet/[slug]">) {
  await connection(); // uses today's date (availability calendar)
  const { slug } = await params;
  const locale = await getLocale();
  const t = await getT();
  const v = await getPublicVehicle(slug);
  if (!v) notFound();

  const [company, discounts, all, query, extras, locations] = await Promise.all([
    getCompany(),
    getDurationDiscounts(),
    getPublicVehicles(),
    searchParams,
    getPublicExtras(),
    getPublicLocations(),
  ]);

  // Two months of availability, starting today
  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 70);
  const busy = await getBusyRanges(v.id, from.toISOString(), to.toISOString());
  const months = buildMonths(busy);

  const name = vehicleName(v);
  const dates = parseDateSearch(query.from, query.to);
  const day = (iso: string) => formatDate(`${iso}T12:00:00Z`, locale, { day: "numeric", month: "long" });
  const datesText = dates.kind === "ok" ? t("vehicle.waDates", { from: day(dates.from), to: day(dates.to) }) : "";
  const bookLink = whatsappLink(company.whatsapp, t("vehicle.waBook", { vehicle: `${name} ${v.year}`, dates: datesText }));
  const askLink = whatsappLink(company.whatsapp, t("vehicle.waAsk", { vehicle: `${name} ${v.year}` }));
  const url = `${SITE}/${locale}/fleet/${v.slug}`;
  const similar = all.filter((x) => x.categoryId === v.categoryId && x.id !== v.id && x.status === "active").slice(0, 3);
  const bookable = v.status === "active";
  const specs: [string, string | number][] = [
    [t("vehicle.specCategory"), v.category ? localized(v.category, locale) : "—"],
    [t("vehicle.specYear"), v.year],
    [t("vehicle.specTransmission"), t(`fleet.transmission.${v.transmission}`)],
    [t("vehicle.specFuel"), t(`fleet.fuel.${v.fuel}`)],
    [t("vehicle.specSeats"), v.seats],
    [t("vehicle.specDoors"), v.doors],
    [t("vehicle.specLuggage"), v.luggage],
    [t("vehicle.specAc"), v.hasAc || v.features.includes("ac") ? t("vehicle.yes") : t("vehicle.no")],
  ];
  const reserveHref = `/${locale}/reserve?vehicle=${v.slug}${dates.kind === "ok" ? `&from=${dates.from}&to=${dates.to}` : ""}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Car",
          name: `${name} ${v.year}`,
          brand: { "@type": "Brand", name: v.brand },
          model: v.model,
          vehicleModelDate: String(v.year),
          vehicleSeatingCapacity: v.seats,
          numberOfDoors: v.doors,
          vehicleTransmission: v.transmission,
          fuelType: v.fuel,
          image: v.images.map(vehicleImageUrl),
          description: localized(v.description, locale),
          offers: {
            "@type": "Offer",
            priceCurrency: "MAD",
            price: v.dailyRate,
            availability: bookable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            url,
          },
        }}
      />

      <Link href={`/${locale}/fleet`} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
        {t("vehicle.back")}
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <div>
            {v.category && <p className="text-sm font-semibold text-gold-700">{localized(v.category, locale)}</p>}
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              {name} <span className="font-normal text-slate-500">{v.year}</span>
            </h1>
            <SpecChips v={v} t={t} className="mt-3" />
          </div>

          {!bookable && <Alert tone="warning">{t("vehicle.unavailable")}</Alert>}

          <Gallery
            images={v.images}
            alt={`${name} ${v.year}`}
            labels={{
              photo: t("vehicle.photo"),
              previous: t("vehicle.galleryPrevious"),
              next: t("vehicle.galleryNext"),
              enlarge: t("vehicle.galleryEnlarge"),
              close: t("vehicle.galleryClose"),
            }}
          />

          <section className="reveal">
            <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.about")}</h2>
            <p className="mt-2 leading-relaxed text-slate-700">{localized(v.description, locale)}</p>
          </section>

          <section className="reveal">
            <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.specs")}</h2>
            <dl className="mt-3 grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 sm:grid-cols-4">
              {specs.map(([label, value]) => (
                <div key={label} className="border-b border-e border-slate-100 p-4">
                  <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-1 font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {(v.features.length > 0 || v.hasAc) && (
            <section className="reveal">
              <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.equipment")}</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {v.hasAc && !v.features.includes("ac") && (
                  <li className="flex items-center gap-2 text-slate-700">
                    <Wind aria-hidden className="size-4 text-gold-600" />
                    {t("vehicle.ac")}
                  </li>
                )}
                {v.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-slate-700">
                    <Check aria-hidden className="size-4 text-gold-600" />
                    {t(`fleet.features.${f as "ac"}`)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="reveal">
            <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.includedTitle")}</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-3">
              {[t("vehicle.included1"), t("vehicle.included2"), t("vehicle.included3")].map((line) => (
                <li key={line} className="flex items-start gap-2 rounded-[var(--radius-card)] bg-gold-50 p-3 text-sm text-slate-700">
                  <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-700" />
                  {line}
                </li>
              ))}
            </ul>
          </section>

          {extras.length > 0 && (
            <section className="reveal">
              <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.extrasTitle")}</h2>
              <p className="mt-1 text-sm text-slate-500">{t("vehicle.extrasNote")}</p>
              <ul className="mt-3 divide-y divide-slate-100 rounded-[var(--radius-card)] border border-slate-200">
                {extras.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-4 p-3 text-sm">
                    <span className="text-slate-700">{localized(x.name, locale)}</span>
                    <span className="shrink-0 font-medium text-ink tabular">
                      {formatMoney(x.price_mad, locale)} {x.pricing === "per_day" ? t("vehicle.perDay") : t("vehicle.perRental")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {locations.length > 0 && (
            <section className="reveal">
              <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.pickupTitle")}</h2>
              <p className="mt-1 text-sm text-slate-500">{t("vehicle.pickupNote")}</p>
              <ul className="mt-3 divide-y divide-slate-100 rounded-[var(--radius-card)] border border-slate-200">
                {locations.map((l) => {
                  const Icon = locationIcon[l.type];
                  return (
                    <li key={l.id} className="flex items-center gap-3 p-3 text-sm">
                      <Icon aria-hidden className="size-4 shrink-0 text-gold-600" strokeWidth={1.5} />
                      <span className="min-w-0 flex-1 text-slate-700">
                        {localized(l.name, locale)} <span className="text-slate-500">· {l.city}</span>
                      </span>
                      <span className="shrink-0 font-medium text-ink tabular">
                        {l.pickup_fee_mad === 0 ? t("vehicle.pickupFree") : formatMoney(l.pickup_fee_mad, locale)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="reveal">
            <h2 className="text-lg font-semibold text-slate-900">{t("vehicle.availability")}</h2>
            <div className="mt-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4">
              <AvailabilityCalendar
                months={months}
                locale={locale}
                labels={{ free: t("vehicle.free"), busy: t("vehicle.busy"), past: t("vehicle.past") }}
              />
            </div>
          </section>
        </div>

        <aside className={bookable ? "pb-20 lg:sticky lg:top-24 lg:self-start lg:pb-0" : "lg:sticky lg:top-24 lg:self-start"}>
          {/* Phones and tablets: price and booking button always within reach
              (the end of the bar is left free for the floating WhatsApp button) */}
          {bookable && (
            <div className="animate-feedback fixed inset-x-0 bottom-0 z-30 border-t border-gold-500/30 bg-ink/95 px-4 py-3 pe-24 text-white shadow-[0_-8px_24px_rgb(16_16_16/0.18)] backdrop-blur lg:hidden">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
                <p className="min-w-0 leading-tight">
                  <span className="block whitespace-nowrap font-display text-lg font-semibold text-gold-400 tabular sm:inline sm:text-xl">
                    {formatMoney(v.dailyRate, locale)}
                  </span>
                  <span className="text-xs text-white/60 sm:text-sm"> {t("vehicle.perDay")}</span>
                </p>
                <Link href={reserveHref} className={buttonVariants({ className: "sheen shrink-0" })}>
                  <CalendarCheck aria-hidden />
                  <span className="sm:hidden">{t("nav.reserve")}</span>
                  <span className="max-sm:hidden">{t("vehicle.bookOnline")}</span>
                </Link>
              </div>
            </div>
          )}
          <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)]">
            <div>
              <p className="text-sm text-slate-500">{t("vehicle.priceFrom")}</p>
              <p className="text-slate-900">
                <span className="text-3xl font-bold tabular">{formatMoney(v.dailyRate, locale)}</span>
                <span className="text-slate-500"> {t("vehicle.perDay")}</span>
              </p>
              {discounts.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {discounts.map((d) => (
                    <li key={d.minDays} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      {t("vehicle.discount", { percent: d.percent, days: d.minDays })}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h2 className="text-sm font-semibold text-slate-900">{t("vehicle.conditions")}</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                <li>{t("vehicle.minAge", { age: v.minDriverAge })}</li>
                <li>{t("vehicle.license", { years: v.minLicenseYears })}</li>
                <li>
                  {t("vehicle.deposit", { amount: formatMoney(v.deposit, locale) })}
                  <span className="block text-xs text-slate-500">{t("vehicle.depositNote")}</span>
                </li>
              </ul>
            </div>

            {bookable && (
              <>
                <Link href={reserveHref} className={buttonVariants({ size: "lg", className: "sheen" })}>
                  <CalendarCheck aria-hidden />
                  {t("vehicle.bookOnline")}
                </Link>
                <a href={bookLink} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp" })}>
                  <WhatsAppIcon />
                  {t("vehicle.bookWhatsapp")}
                </a>
              </>
            )}
            <a href={askLink} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary" })}>
              {t("vehicle.ask")}
            </a>
            <p className="flex gap-2 text-xs text-slate-500">
              <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {t("booking.noPayment")}
            </p>
            <div className="border-t border-slate-100 pt-4">
              <ShareButtons
                url={url}
                text={`${name} ${v.year} — ${company.name}`}
                labels={{ share: t("vehicle.share"), copy: t("vehicle.copyLink"), copied: t("vehicle.copied") }}
              />
            </div>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t("vehicle.similar")}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => (
              <VehicleCard key={s.id} v={s} locale={locale} t={t} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
