import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Briefcase, CarFront, Cog, Fuel, Users } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Translator } from "@/i18n/translator";
import { formatDate, formatMoney, localized } from "@/lib/format";
import { vehicleImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { FleetState, PublicVehicle } from "../queries";

export function vehicleName(v: Pick<PublicVehicle, "brand" | "model">) {
  return `${v.brand} ${v.model}`;
}

export function SpecChips({ v, t, className }: { v: PublicVehicle; t: Translator; className?: string }) {
  const items = [
    { Icon: Users, label: t("vehicle.seats", { count: v.seats }) },
    { Icon: Cog, label: t(`fleet.transmission.${v.transmission}`) },
    { Icon: Fuel, label: t(`fleet.fuel.${v.fuel}`) },
    { Icon: Briefcase, label: t("vehicle.luggage", { count: v.luggage }) },
  ];
  return (
    <ul className={cn("flex flex-wrap gap-x-3 gap-y-1.5 text-sm text-slate-600", className)}>
      {items.map(({ Icon, label }) => (
        <li key={label} className="inline-flex items-center gap-1.5">
          <Icon aria-hidden className="size-4 text-slate-400" />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** "Disponible" (green), "Louée jusqu'au JJ/MM" (orange) or "En entretien" (grey). */
export function StatusBadge({
  status,
  locale,
  t,
  className,
}: {
  status: FleetState;
  locale: Locale;
  t: Translator;
  className?: string;
}) {
  const until = status.until ? formatDate(status.until, locale, { day: "2-digit", month: "2-digit" }) : null;
  const label =
    status.state === "available"
      ? t("fleetStatus.available")
      : status.state === "rented"
        ? until
          ? t("fleetStatus.rentedUntil", { date: until })
          : t("fleetStatus.rented")
        : t("fleetStatus.maintenance");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur",
        status.state === "available" && "bg-emerald-600/95 text-white",
        status.state === "rented" && "bg-orange-500/95 text-white",
        status.state === "maintenance" && "bg-slate-600/95 text-white",
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full bg-white", status.state === "available" && "animate-pulse motion-reduce:animate-none")} />
      {label}
    </span>
  );
}

export function VehicleCard({
  v,
  locale,
  t,
  query = "",
  available,
  priority = false,
  status,
}: {
  v: PublicVehicle;
  locale: Locale;
  t: Translator;
  /** Carries the date search into the detail page (?from=…&to=…). */
  query?: string;
  available?: boolean;
  priority?: boolean;
  /** Current state (badge on the photo). */
  status?: FleetState;
}) {
  const href = `/${locale}/fleet/${v.slug}${query}`;
  const soon = v.status !== "active";
  return (
    <article className="reveal group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-gold-300 hover:shadow-[var(--shadow-raised)]">
      <Link href={href} className="relative block aspect-[16/10] bg-linear-to-b from-slate-100 to-slate-200" tabIndex={-1} aria-hidden>
        {v.images[0] ? (
          <Image
            src={vehicleImageUrl(v.images[0])}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 ease-[var(--ease-premium)] group-hover:scale-[1.04]"
          />
        ) : (
          <span className="grid h-full place-items-center text-slate-400">
            <CarFront aria-hidden className="size-16" strokeWidth={1.2} />
          </span>
        )}
        {v.category && (
          <span className="absolute start-3 top-3 rounded-full bg-ink/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gold-300 backdrop-blur">
            {localized(v.category, locale)}
          </span>
        )}
        {status && <StatusBadge status={status} locale={locale} t={t} className="absolute end-3 top-3" />}
      </Link>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink">
            <Link href={href} className="hover:text-gold-700">
              {vehicleName(v)}
            </Link>{" "}
            <span className="text-sm font-normal text-slate-500">{v.year}</span>
          </h3>
          {available && <p className="mt-0.5 text-sm font-medium text-emerald-700">{t("publicFleet.available")}</p>}
          {soon && <p className="mt-0.5 text-sm font-medium text-amber-700">{t("publicFleet.soon")}</p>}
        </div>
        <SpecChips v={v} t={t} />
        <p className="-mt-2 text-xs text-slate-500">
          {t("vehicle.depositShort", { amount: formatMoney(v.deposit, locale) })}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-ink">
            <span className="text-xs text-slate-500">{t("publicFleet.fromPrice", { price: "" }).trim()} </span>
            <span className="font-display text-2xl font-semibold text-gold-700 tabular">{formatMoney(v.dailyRate, locale)}</span>
            <span className="text-sm text-slate-500"> {t("vehicle.perDay")}</span>
          </p>
          <Link
            href={href}
            className="sheen inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-300 group-hover:bg-gold-500 group-hover:text-ink hover:bg-gold-400"
          >
            {t("publicFleet.view")}
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
