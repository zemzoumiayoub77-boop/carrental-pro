import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, localized } from "@/lib/format";
import { getAvailableVehicleIds, getFleetStatus, getPublicCategories, getPublicVehicles } from "@/features/public/queries";
import { parseDateSearch } from "@/features/public/search";
import { VehicleCard } from "@/features/public/components/vehicle-card";
import { Alert, Field, Input, Select } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { TRANSMISSIONS } from "@/features/fleet/constants";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getT();
  return {
    title: t("publicFleet.title"),
    description: t("publicFleet.metaDescription"),
    alternates: { canonical: `/${locale}/fleet`, languages: { fr: "/fr/fleet", ar: "/ar/fleet", en: "/en/fleet" } },
  };
}

export default async function FleetPage({ searchParams }: PageProps<"/[locale]/fleet">) {
  const t = await getT();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("publicFleet.title")}</h1>
      <p className="mt-2 text-slate-600">{t("publicFleet.subtitle")}</p>
      {/* Filters come from the URL (request data); the catalogue itself is cached. */}
      <Suspense fallback={<FleetSkeleton />}>
        <FleetResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function FleetResults({ searchParams }: { searchParams: PageProps<"/[locale]/fleet">["searchParams"] }) {
  await connection(); // date search is relative to today
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const [vehicles, categories, status] = await Promise.all([getPublicVehicles(), getPublicCategories(), getFleetStatus()]);

  const category = categories.some((c) => c.id === one(params.category)) ? one(params.category) : undefined;
  const transmission = (TRANSMISSIONS as readonly string[]).includes(one(params.transmission) ?? "")
    ? one(params.transmission)
    : undefined;
  const seats = Math.min(Math.max(Number(one(params.seats)) || 0, 0), 9);
  const dates = parseDateSearch(one(params.from), one(params.to));
  const available = dates.kind === "ok" ? await getAvailableVehicleIds(dates.startIso, dates.endIso) : null;

  const results = vehicles
    .filter((v) => !category || v.categoryId === category)
    .filter((v) => !transmission || v.transmission === transmission)
    .filter((v) => v.seats >= seats)
    .filter((v) => !available || available.has(v.id));
  const query = dates.kind === "ok" ? `?from=${dates.from}&to=${dates.to}` : "";
  const day = (iso: string) => formatDate(`${iso}T12:00:00Z`, locale, { day: "numeric", month: "long" });

  return (
    <>
      <form method="get" className="mt-6 grid grid-cols-2 gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 shadow-[var(--shadow-card)] lg:grid-cols-[1fr_1fr_1fr_1fr_8rem_auto] lg:items-end">
        <Field id="from" label={t("publicFleet.from")}>
          <Input id="from" name="from" type="date" dir="ltr" defaultValue={dates.kind === "ok" ? dates.from : one(params.from)} />
        </Field>
        <Field id="to" label={t("publicFleet.to")}>
          <Input id="to" name="to" type="date" dir="ltr" defaultValue={dates.kind === "ok" ? dates.to : one(params.to)} />
        </Field>
        <Field id="category" label={t("publicFleet.category")}>
          <Select id="category" name="category" defaultValue={category ?? ""}>
            <option value="">{t("publicFleet.any")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {localized(c.name, locale)}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="transmission" label={t("publicFleet.transmission")}>
          <Select id="transmission" name="transmission" defaultValue={transmission ?? ""}>
            <option value="">{t("publicFleet.any")}</option>
            {TRANSMISSIONS.map((x) => (
              <option key={x} value={x}>
                {t(`fleet.transmission.${x}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="seats" label={t("publicFleet.seats")}>
          <Select id="seats" name="seats" defaultValue={seats ? String(seats) : ""}>
            <option value="">{t("publicFleet.any")}</option>
            {[4, 5, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n}+
              </option>
            ))}
          </Select>
        </Field>
        <div className="col-span-2 flex gap-2 sm:col-span-1 sm:items-end lg:col-span-1">
          <button type="submit" className={buttonVariants({ className: "flex-1" })}>
            {t("publicFleet.apply")}
          </button>
          <Link href={`/${locale}/fleet`} className={buttonVariants({ variant: "ghost" })}>
            {t("publicFleet.reset")}
          </Link>
        </div>
      </form>

      <div className="mt-5 flex flex-col gap-2" aria-live="polite">
        {dates.kind === "invalid" && <Alert tone="warning">{t(`publicFleet.invalid.${dates.reason}`)}</Alert>}
        <p className="text-sm font-medium text-slate-700">
          {dates.kind === "ok"
            ? t("publicFleet.availableFor", { count: results.length, from: day(dates.from), to: day(dates.to), days: dates.days })
            : t("publicFleet.count", { count: results.length })}
        </p>
        <p className="text-xs text-slate-500">{t("publicFleet.priceNote")}</p>
      </div>

      {results.length === 0 ? (
        <p className="mt-8 rounded-[var(--radius-card)] border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
          {t("publicFleet.none")}
        </p>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((v, i) => (
            <VehicleCard key={v.id} v={v} locale={locale} t={t} query={query} available={!!available} priority={i < 3} status={status[v.id]} />
          ))}
        </div>
      )}
    </>
  );
}

function FleetSkeleton() {
  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-[var(--radius-card)] bg-slate-100" />
      ))}
    </div>
  );
}
