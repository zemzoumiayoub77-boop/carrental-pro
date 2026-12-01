import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { getMessages } from "@/i18n/messages";
import type { Messages } from "@/i18n/translator";
import { localized } from "@/lib/format";
import { getPublicLocations, getPublicVehicle } from "@/features/public/queries";
import { companyToday, parseDateSearch } from "@/features/public/search";
import { pageMetadata } from "@/features/public/page-meta";
import { getPublicExtras } from "@/features/booking/queries";
import { BookingForm } from "@/features/booking/components/booking-form";
import { buttonVariants } from "@/components/ui/button";

export const generateMetadata = () => pageMetadata("/reserve", "booking.title", "booking.metaDescription");

export default async function ReservePage({ searchParams }: PageProps<"/[locale]/reserve">) {
  const t = await getT();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("booking.title")}</h1>
      <Suspense fallback={<div className="mt-6 h-[28rem] animate-pulse rounded-[var(--radius-card)] bg-slate-100" />}>
        <Reserve searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Reserve({ searchParams }: { searchParams: PageProps<"/[locale]/reserve">["searchParams"] }) {
  await connection(); // uses today's date (date limits)
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const slug = one(params.vehicle);
  const vehicle = slug ? await getPublicVehicle(slug) : null;

  if (!vehicle || vehicle.status !== "active") {
    return (
      <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-slate-700">{vehicle ? t("vehicle.unavailable") : t("publicFleet.none")}</p>
        <Link href={`/${locale}/fleet`} className={buttonVariants({ className: "mt-4" })}>
          {t("home.featuredAll")}
        </Link>
      </div>
    );
  }

  const [locations, extras, messages] = await Promise.all([getPublicLocations(), getPublicExtras(), getMessages(locale)]);
  const dates = parseDateSearch(one(params.from), one(params.to));
  const subset = {
    booking: messages.booking,
    form: messages.form,
    captcha: messages.captcha,
    fleet: { extras: { pricingTypes: messages.fleet.extras.pricingTypes } },
  } as unknown as Partial<Messages>;

  return (
    <div className="mt-6">
      <BookingForm
        locale={locale}
        messages={subset}
        vehicle={{
          id: vehicle.id,
          slug: vehicle.slug,
          name: `${vehicle.brand} ${vehicle.model} ${vehicle.year}`,
          image: vehicle.images[0] ?? null,
          dailyRate: vehicle.dailyRate,
        }}
        locations={locations.map((l) => ({
          id: l.id,
          name: localized(l.name, locale),
          type: l.type,
          pickupFee: l.pickup_fee_mad,
          returnFee: l.return_fee_mad,
        }))}
        extras={extras.map((x) => ({
          id: x.id,
          name: localized(x.name, locale),
          description: x.description ? localized(x.description, locale) : null,
          price: x.price_mad,
          pricing: x.pricing,
          maxQuantity: x.max_quantity,
        }))}
        defaults={dates.kind === "ok" ? { from: dates.from, to: dates.to } : {}}
        today={companyToday()}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
        links={{ terms: `/${locale}/terms`, privacy: `/${locale}/privacy`, fleet: `/${locale}/fleet` }}
      />
    </div>
  );
}
