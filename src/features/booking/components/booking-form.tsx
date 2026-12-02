"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { CarFront, Check, Loader2, Minus, Plus, TriangleAlert } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { createTranslator, type Messages } from "@/i18n/translator";
import { TIME_SLOTS } from "@/lib/datetime";
import { formatDate, formatMoney } from "@/lib/format";
import { initialActionState } from "@/lib/form";
import { vehicleImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { quoteAction, submitReservationAction, type QuoteResult } from "../actions";
import { Turnstile } from "@/components/shared/turnstile";

export type BookingVehicle = { id: string; slug: string; name: string; image: string | null; dailyRate: number };
export type BookingLocation = { id: string; name: string; type: string; pickupFee: number; returnFee: number };
export type BookingExtra = { id: string; name: string; description: string | null; price: number; pricing: "per_day" | "per_rental"; maxQuantity: number };

type Step = 1 | 2 | 3;

export function BookingForm({
  locale,
  messages,
  vehicle,
  locations,
  extras,
  defaults,
  today,
  turnstileSiteKey,
  links,
}: {
  locale: Locale;
  /** Subset of the dictionaries needed by the form (booking, form, fleet.extras…). */
  messages: Partial<Messages>;
  vehicle: BookingVehicle;
  locations: BookingLocation[];
  extras: BookingExtra[];
  defaults: { from?: string; to?: string };
  today: string;
  turnstileSiteKey?: string;
  links: { terms: string; privacy: string; fleet: string };
}) {
  const t = useMemo(() => createTranslator(messages as Messages), [messages]);
  const money = (n: number) => formatMoney(n, locale);

  const [step, setStep] = useState<Step>(1);
  const [from, setFrom] = useState(defaults.from ?? "");
  const [fromTime, setFromTime] = useState("10:00");
  const [to, setTo] = useState(defaults.to ?? "");
  const [toTime, setToTime] = useState("10:00");
  const [pickupId, setPickupId] = useState(locations[0]?.id ?? "");
  const [differentReturn, setDifferentReturn] = useState(false);
  const [returnId, setReturnId] = useState(locations[0]?.id ?? "");
  const [flight, setFlight] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});

  const effectiveReturn = differentReturn ? returnId : pickupId;
  const extrasPayload = useMemo(
    () => Object.entries(qty).filter(([, q]) => q > 0).map(([extra_id, quantity]) => ({ extra_id, quantity })),
    [qty],
  );
  const pickupIsAirport = locations.find((l) => l.id === pickupId)?.type === "airport";
  const locationName = (id: string) => locations.find((l) => l.id === id)?.name ?? "";

  // --- Live quote (database-computed) -------------------------------------
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [quoting, startQuote] = useTransition();
  const requestId = useRef(0);
  const canQuote = !!(from && to && pickupId && effectiveReturn);

  useEffect(() => {
    if (!canQuote) return;
    const id = ++requestId.current;
    const timer = setTimeout(() => {
      startQuote(async () => {
        const result = await quoteAction(locale, {
          vehicleId: vehicle.id,
          from,
          fromTime,
          to,
          toTime,
          pickupId,
          returnId: effectiveReturn,
          extras: extrasPayload,
        });
        if (id === requestId.current) setQuote(result);
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [canQuote, locale, vehicle.id, from, fromTime, to, toTime, pickupId, effectiveReturn, extrasPayload]);

  const quoteOk = canQuote && quote?.ok === true && quote.available;

  // --- Submission ------------------------------------------------------------
  const [state, action] = useActionState(submitReservationAction, initialActionState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};

  const steps: { n: Step; label: string }[] = [
    { n: 1, label: t("booking.steps.dates") },
    { n: 2, label: t("booking.steps.extras") },
    { n: 3, label: t("booking.steps.details") },
  ];

  const quotePanel = (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
          {vehicle.image ? (
            <Image src={vehicleImageUrl(vehicle.image)} alt="" fill sizes="80px" className="object-cover" />
          ) : (
            <CarFront aria-hidden className="m-auto mt-3 size-7 text-slate-300" />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{vehicle.name}</p>
          <Link href={links.fleet} className="text-xs text-gold-700 hover:underline">
            {t("booking.changeVehicle")}
          </Link>
        </div>
      </div>
      <div className="border-t border-slate-100 pt-3" aria-live="polite">
        <p className="mb-2 text-sm font-semibold text-slate-900">{t("booking.quote.title")}</p>
        {!canQuote ? (
          <p className="text-sm text-slate-600">{t("booking.quote.chooseDates")}</p>
        ) : quoting && !quote ? (
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 aria-hidden className="size-4 animate-spin" /> {t("booking.quote.loading")}
          </p>
        ) : quote && !quote.ok ? (
          <p className="flex gap-2 text-sm text-red-700">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {quote.error}
          </p>
        ) : quote?.ok ? (
          <div className={cn("flex flex-col gap-1.5 text-sm", quoting && "opacity-60")}>
            {!quote.available && (
              <div className="mb-1 rounded-lg bg-red-50 p-2 text-red-800">
                {t("booking.quote.unavailable")}{" "}
                <Link href={links.fleet} className="font-semibold underline">
                  {t("booking.quote.seeOthers")}
                </Link>
              </div>
            )}
            {/* Itinerary reminder: what the customer chose, next to the price */}
            <dl className="mb-1.5 flex flex-col gap-1.5 rounded-lg bg-mist p-2.5 text-xs text-slate-700">
              {[
                { label: t("booking.summary.pickup"), day: from, time: fromTime, place: locationName(pickupId) },
                { label: t("booking.summary.return"), day: to, time: toTime, place: locationName(effectiveReturn) },
              ].map((leg) => (
                <div key={leg.label} className="flex gap-2">
                  <dt className="w-14 shrink-0 font-semibold text-slate-900">{leg.label}</dt>
                  <dd className="min-w-0">
                    {formatDate(`${leg.day}T12:00:00Z`, locale, { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                    <bdi dir="ltr" className="tabular">{leg.time}</bdi>
                    <span className="block truncate text-slate-500">{leg.place}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <Row
              label={t("booking.quote.daysRate", { count: quote.quote.rental_days, rate: money(quote.quote.daily_rate_mad) })}
              value={money(quote.quote.subtotal_mad)}
            />
            {quote.quote.discount_mad > 0 && (
              <Row
                label={t("booking.quote.discount", { percent: quote.quote.discount_percent })}
                value={`−${money(quote.quote.discount_mad)}`}
                className="text-emerald-700"
              />
            )}
            {quote.quote.extras_total_mad > 0 && <Row label={t("booking.quote.extras")} value={money(quote.quote.extras_total_mad)} />}
            {quote.quote.fees_mad > 0 && <Row label={t("booking.quote.fees")} value={money(quote.quote.fees_mad)} />}
            <div className="mt-1 flex items-baseline justify-between border-t border-slate-100 pt-2">
              <span className="font-semibold text-slate-900">{t("booking.quote.total")}</span>
              <span className="text-xl font-bold text-slate-900 tabular">{money(quote.quote.total_mad)}</span>
            </div>
            <Row label={t("booking.quote.deposit")} value={money(quote.quote.deposit_mad)} className="text-slate-500" />
          </div>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">{t("booking.noPayment")}</p>
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <form action={action} className="flex min-w-0 flex-col gap-5" noValidate>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="vehicle_id" value={vehicle.id} />
        <input type="hidden" name="from" value={from} />
        <input type="hidden" name="from_time" value={fromTime} />
        <input type="hidden" name="to" value={to} />
        <input type="hidden" name="to_time" value={toTime} />
        <input type="hidden" name="pickup_location_id" value={pickupId} />
        <input type="hidden" name="return_location_id" value={effectiveReturn} />
        <input type="hidden" name="extras" value={JSON.stringify(extrasPayload)} />
        <input type="hidden" name="flight_number" value={pickupIsAirport ? flight : ""} />
        {/* Honeypot: hidden from people, tempting for bots */}
        <div aria-hidden className="absolute -start-[9999px] h-0 overflow-hidden">
          <label>
            Website <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        <ol className="flex gap-2" aria-label={t("booking.stepOf", { n: step })}>
          {steps.map((s) => (
            <li key={s.n} className="flex-1">
              <span
                aria-current={s.n === step ? "step" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium",
                  s.n === step ? "border-gold-300 bg-gold-50 text-gold-800" : s.n < step ? "border-slate-200 text-slate-700" : "border-slate-200 text-slate-400",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs tabular",
                    s.n < step ? "bg-emerald-600 text-white" : s.n === step ? "bg-gold-500 text-ink" : "bg-slate-100",
                  )}
                >
                  {s.n < step ? <Check aria-hidden className="size-3.5" /> : s.n}
                </span>
                <span className="hidden truncate sm:inline">{s.label}</span>
              </span>
            </li>
          ))}
        </ol>

        {state.error && <Alert>{state.error}</Alert>}

        {/* Step 1 — dates and places */}
        <section hidden={step !== 1} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">{t("booking.steps.dates")}</h2>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <Field id="b-from" label={t("booking.from")}>
              <Input id="b-from" type="date" dir="ltr" min={today} value={from} onChange={(e) => setFrom(e.target.value)} required />
            </Field>
            <Field id="b-from-time" label={t("booking.fromTime")}>
              <Select id="b-from-time" dir="ltr" value={fromTime} onChange={(e) => setFromTime(e.target.value)}>
                {TIME_SLOTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field id="b-to" label={t("booking.to")}>
              <Input id="b-to" type="date" dir="ltr" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} required />
            </Field>
            <Field id="b-to-time" label={t("booking.toTime")}>
              <Select id="b-to-time" dir="ltr" value={toTime} onChange={(e) => setToTime(e.target.value)}>
                {TIME_SLOTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field id="b-pickup" label={t("booking.pickup")}>
            <Select id="b-pickup" value={pickupId} onChange={(e) => setPickupId(e.target.value)}>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                  {l.pickupFee > 0 ? ` (+${money(l.pickupFee)})` : ""}
                </option>
              ))}
            </Select>
          </Field>
          {pickupIsAirport && (
            <Field id="b-flight" label={t("booking.flight")} hint={t("booking.flightHint")}>
              <Input id="b-flight" dir="ltr" value={flight} maxLength={10} onChange={(e) => setFlight(e.target.value)} />
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="size-4 accent-gold-600"
              checked={differentReturn}
              onChange={(e) => setDifferentReturn(e.target.checked)}
            />
            {t("booking.differentReturn")}
          </label>
          {differentReturn && (
            <Field id="b-return" label={t("booking.dropoff")}>
              <Select id="b-return" value={returnId} onChange={(e) => setReturnId(e.target.value)}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                    {l.returnFee > 0 ? ` (+${money(l.returnFee)})` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <div className="lg:hidden">{quotePanel}</div>
          <div className="flex justify-end">
            <Button size="lg" onClick={() => setStep(2)} disabled={!quoteOk || quoting}>
              {t("booking.next")}
            </Button>
          </div>
        </section>

        {/* Step 2 — extras */}
        <section hidden={step !== 2} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t("booking.steps.extras")}</h2>
            <p className="text-sm text-slate-600">{t("booking.extrasHint")}</p>
          </div>
          {extras.length === 0 ? (
            <p className="text-sm text-slate-600">{t("booking.noExtras")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {extras.map((x) => {
                const n = qty[x.id] ?? 0;
                const set = (value: number) => setQty((q) => ({ ...q, [x.id]: Math.max(0, Math.min(x.maxQuantity, value)) }));
                return (
                  <li
                    key={x.id}
                    className={cn("flex items-center gap-3 rounded-lg border p-3", n > 0 ? "border-gold-300 bg-gold-50/50" : "border-slate-200")}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">{x.name}</p>
                      <p className="text-sm text-slate-600">
                        {money(x.price)} {t(`fleet.extras.pricingTypes.${x.pricing}`)}
                        {x.description ? ` · ${x.description}` : ""}
                      </p>
                    </div>
                    {x.maxQuantity === 1 ? (
                      <input
                        type="checkbox"
                        aria-label={x.name}
                        className="size-5 accent-gold-600"
                        checked={n > 0}
                        onChange={(e) => set(e.target.checked ? 1 : 0)}
                      />
                    ) : (
                      <div className="flex items-center gap-1">
                        <Button variant="secondary" size="icon" className="size-9" aria-label={`${t("booking.decrease")} — ${x.name}`} disabled={n === 0} onClick={() => set(n - 1)}>
                          <Minus aria-hidden />
                        </Button>
                        <span className="w-6 text-center font-semibold tabular" aria-live="polite">
                          {n}
                        </span>
                        <Button variant="secondary" size="icon" className="size-9" aria-label={`${t("booking.increase")} — ${x.name}`} disabled={n >= x.maxQuantity} onClick={() => set(n + 1)}>
                          <Plus aria-hidden />
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="lg:hidden">{quotePanel}</div>
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>
              {t("booking.back")}
            </Button>
            <Button size="lg" onClick={() => setStep(3)} disabled={!quoteOk || quoting}>
              {t("booking.next")}
            </Button>
          </div>
        </section>

        {/* Step 3 — customer details (uncontrolled; values echoed back on error) */}
        <section hidden={step !== 3} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">{t("booking.steps.details")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="full_name" label={t("booking.fullName")} error={err.full_name}>
              <Input id="full_name" name="full_name" autoComplete="name" defaultValue={v.full_name} aria-invalid={!!err.full_name} required />
            </Field>
            <Field id="phone" label={t("booking.phone")} hint={t("booking.phoneHint")} error={err.phone}>
              <Input id="phone" name="phone" type="tel" dir="ltr" autoComplete="tel" inputMode="tel" defaultValue={v.phone} aria-invalid={!!err.phone} required />
            </Field>
            <Field id="email" label={t("booking.emailField")} hint={t("booking.emailHint")} error={err.email}>
              <Input id="email" name="email" type="email" dir="ltr" autoComplete="email" defaultValue={v.email} aria-invalid={!!err.email} />
            </Field>
            <Field id="date_of_birth" label={t("booking.dob")} error={err.date_of_birth}>
              <Input id="date_of_birth" name="date_of_birth" type="date" dir="ltr" autoComplete="bday" max={today} defaultValue={v.date_of_birth} aria-invalid={!!err.date_of_birth} required />
            </Field>
            <Field id="license_issued_on" label={t("booking.license")} hint={t("booking.licenseHint")} error={err.license_issued_on}>
              <Input id="license_issued_on" name="license_issued_on" type="date" dir="ltr" max={today} defaultValue={v.license_issued_on} aria-invalid={!!err.license_issued_on} />
            </Field>
            <Field id="nationality" label={t("booking.nationality")} error={err.nationality}>
              <Input id="nationality" name="nationality" autoComplete="country-name" defaultValue={v.nationality} />
            </Field>
          </div>
          <Field id="message" label={t("booking.message")} error={err.message}>
            <Textarea id="message" name="message" rows={3} maxLength={1000} placeholder={t("booking.messagePlaceholder")} defaultValue={v.message} />
          </Field>
          <label className={cn("flex items-start gap-3 text-sm text-slate-700", err.consent && "text-red-700")}>
            <input type="checkbox" name="consent" className="mt-0.5 size-4 shrink-0 accent-gold-600" defaultChecked={v.consent === "on"} required />
            <span>
              {t("booking.consentBefore")}{" "}
              <a href={links.terms} target="_blank" className="font-medium text-gold-700 underline">
                {t("booking.consentTerms")}
              </a>{" "}
              {t("booking.consentAnd")}{" "}
              <a href={links.privacy} target="_blank" className="font-medium text-gold-700 underline">
                {t("booking.consentPrivacy")}
              </a>
              .
            </span>
          </label>
          <Turnstile siteKey={turnstileSiteKey} locale={locale} action="booking" resetKey={state} unavailableText={t("captcha.unavailable")} />
          <div className="lg:hidden">{quotePanel}</div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setStep(2)}>
              {t("booking.back")}
            </Button>
            <SubmitButton pendingLabel={t("booking.submitting")} className={buttonVariants({ size: "lg" })}>
              {t("booking.submit")}
            </SubmitButton>
          </div>
        </section>
      </form>

      <aside className="hidden lg:block">
        <div className="sticky top-24">{quotePanel}</div>
      </aside>
    </div>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 text-slate-700", className)}>
      <span>{label}</span>
      <span className="font-medium tabular">{value}</span>
    </div>
  );
}
