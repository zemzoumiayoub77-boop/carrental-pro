import { getTranslator } from "@/i18n/messages";
import { formatMoney, formatPlate, localized } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { COMPANY_TIMEZONE } from "@/i18n/config";
import { Logo } from "@/components/layout/logo";
import type { ContractDocumentData } from "../queries";
import { DAMAGE_ZONES } from "../zones";
import { CarDiagram, FuelGauge } from "./car-diagram";

/**
 * The rental contract as an A4 document, French and Arabic side by side.
 * Printed from the browser ("Enregistrer en PDF") and shown on the customer's
 * share link. Values are written once; every label is bilingual.
 */

const dateFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: COMPANY_TIMEZONE, day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: COMPANY_TIMEZONE, hour: "2-digit", minute: "2-digit" });
const day = (v: string | null | undefined) => (v ? dateFmt.format(new Date(v.length === 10 ? `${v}T12:00:00Z` : v)) : "");
const dayTime = (v: string) => `${dateFmt.format(new Date(v))} ${timeFmt.format(new Date(v))}`;
const dh = (n: number) => formatMoney(n, "fr");

export async function ContractDocument({ data }: { data: ContractDocumentData }) {
  const [fr, ar] = await Promise.all([getTranslator("fr"), getTranslator("ar")]);
  const { contract: c, reservation: r, customer: cu, vehicle: v, company } = data;
  const L = (key: string) => ({ fr: fr(`contracts.doc.${key}` as never), ar: ar(`contracts.doc.${key}` as never) });
  const d2 = c.second_driver ?? {};
  const hasDriver2 = Object.values(d2).some(Boolean);
  const zoneLabels = Object.fromEntries([
    ...DAMAGE_ZONES.map((z) => [z, `${fr(`contracts.zones.${z}`)} / ${ar(`contracts.zones.${z}`)}`]),
    ["diagram", fr("contracts.zones.diagram")],
  ]);
  const termsFr = company.terms.fr?.trim() ?? "";
  const termsAr = company.terms.ar?.trim() ?? "";
  const legal = [
    company.rc && `RC ${company.rc}`,
    company.ice && `ICE ${company.ice}`,
    company.if && `IF ${company.if}`,
    company.patente && `Patente ${company.patente}`,
  ].filter(Boolean);

  return (
    <article
      dir="ltr"
      lang="fr"
      className="contract-doc mx-auto w-full max-w-[210mm] bg-white p-4 text-[9.5pt] leading-snug text-ink shadow-sm ring-1 ring-slate-200 sm:p-[12mm] print:max-w-none print:p-0 print:shadow-none print:ring-0"
    >
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b-2 border-gold-500 pb-3">
        <div className="min-w-0">
          {company.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- agency logo from storage
            <img src={company.logoUrl} alt={company.name} className="h-14 w-auto" />
          ) : (
            <Logo variant="ink" className="h-14" />
          )}
          <p className="mt-1.5 text-[8pt] leading-tight text-slate-600">
            {localized(company.address, "fr")}
            <br />
            <bdi dir="ltr">{formatPhone(company.phone)}</bdi> · {company.email}
            {legal.length > 0 && (
              <>
                <br />
                {legal.join(" · ")}
              </>
            )}
          </p>
        </div>
        <div className="shrink-0 text-end">
          <h1 className="font-display text-[13pt] font-bold uppercase leading-tight">{L("title").fr}</h1>
          <p dir="rtl" lang="ar" className="ar text-[13pt] font-bold leading-tight">
            {L("title").ar}
          </p>
          <p className="mt-1.5 text-[10pt]">
            N° <span className="font-bold tabular">{c.number}</span>
          </p>
          <p className="text-[8.5pt] text-slate-600">
            {L("date").fr} / <bdi className="ar">{L("date").ar}</bdi> : {day(c.created_at)}
          </p>
          <p className="text-[8.5pt] text-slate-600">
            {L("reference").fr} / <bdi className="ar">{L("reference").ar}</bdi> : {r.reference}
          </p>
        </div>
      </header>

      {/* Parties and vehicle */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 print:grid-cols-2">
        <Section title={L("renter")}>
          <Row label={L("fullName")} value={cu.full_name} />
          <Row label={L("idNumber")} value={cu.id_document_number} />
          <Row label={L("birthDate")} value={day(cu.date_of_birth)} />
          <Row label={L("nationality")} value={cu.nationality} />
          <Row label={L("address")} value={[cu.address, cu.city].filter(Boolean).join(", ")} />
          <Row label={L("phone")} value={formatPhone(cu.phone)} ltr />
          <Row label={L("license")} value={cu.driver_license_number} />
          <Row label={L("licenseDate")} value={day(cu.license_issued_on)} />
        </Section>
        <Section title={L("secondDriver")}>
          {hasDriver2 ? (
            <>
              <Row label={L("fullName")} value={d2.full_name} />
              <Row label={L("idNumber")} value={d2.id_number} />
              <Row label={L("license")} value={d2.license_number} />
              <Row label={L("licenseDate")} value={day(d2.license_issued_on)} />
              <Row label={L("phone")} value={d2.phone ? formatPhone(d2.phone) : ""} ltr />
              <Row label={L("address")} value={d2.address} />
            </>
          ) : (
            <p className="py-2 text-center text-slate-500">
              {L("none").fr} / <bdi className="ar">{L("none").ar}</bdi>
            </p>
          )}
        </Section>

        <Section title={L("vehicle")}>
          <Row label={L("brandModel")} value={`${v.brand} ${v.model} (${v.year})`} />
          <Row label={L("plate")} value={formatPlate(v.plate_number)} ltr />
          <Row label={L("color")} value={v.color} />
          <Row label={L("fuelType")} value={fr(`fleet.fuel.${v.fuel_type}` as never)} />
          <div className="mt-1 grid grid-cols-2 gap-1.5 border-t border-slate-200 pt-1.5">
            <StateBox title={L("departure")} km={c.mileage_out} fuel={c.fuel_out} kmLabel={L("mileage")} fuelLabel={L("fuel")} />
            <StateBox title={L("return")} km={c.mileage_in} fuel={c.fuel_in} kmLabel={L("mileage")} fuelLabel={L("fuel")} />
          </div>
        </Section>

        <Section title={L("rental")}>
          <Row label={L("start")} value={dayTime(r.startAt)} />
          <Row label={L("pickupPlace")} value={`${localized(r.pickup, "fr")}${r.pickup?.ar ? ` · ${r.pickup.ar}` : ""}`} />
          <Row label={L("end")} value={dayTime(r.endAt)} />
          <Row label={L("returnPlace")} value={`${localized(r.dropoff, "fr")}${r.dropoff?.ar ? ` · ${r.dropoff.ar}` : ""}`} />
          <Row label={L("days")} value={String(r.days)} />
        </Section>
      </div>

      {/* Price */}
      <Section title={L("price")} className="mt-3">
        <div className="grid gap-x-6 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <Row label={L("dailyRate")} value={`${dh(r.dailyRate)} × ${r.days}`} />
            <Row label={L("subtotal")} value={dh(r.subtotal)} />
            {r.discount > 0 && <Row label={L("discount")} value={`−${dh(r.discount)}`} />}
            {r.extras.map((x, i) => (
              <Row key={i} label={{ fr: `${localized(x.name, "fr")} × ${x.quantity}`, ar: x.name?.ar ?? "" }} value={dh(x.total)} />
            ))}
            {r.fees > 0 && <Row label={L("fees")} value={dh(r.fees)} />}
          </div>
          <div>
            <Row label={L("total")} value={dh(r.total)} strong />
            <Row label={L("advance")} value={dh(data.paid)} />
            <Row label={L("balance")} value={dh(Math.max(0, data.balance))} strong />
            <Row label={L("deposit")} value={`${dh(r.deposit)}${data.depositHeld > 0 ? ` (${L("depositHeld").fr} ${dh(data.depositHeld)})` : ""}`} />
          </div>
        </div>
      </Section>

      {/* Damages + photos */}
      <Section title={L("damages")} className="mt-3 break-inside-avoid">
        <div className="grid grid-cols-[28mm_1fr] gap-3">
          <CarDiagram marked={c.damages.map((d) => d.zone)} labels={zoneLabels} className="w-full" />
          <div className="min-w-0">
            {c.damages.length === 0 ? (
              <p className="text-slate-500">
                {L("noDamage").fr} / <bdi className="ar">{L("noDamage").ar}</bdi>
              </p>
            ) : (
              <ol className="flex flex-col gap-0.5">
                {c.damages.map((d, i) => (
                  <li key={d.zone} className="flex gap-1.5">
                    <span className="grid size-4 shrink-0 place-items-center rounded-full bg-red-600 text-[7pt] font-bold text-white">{i + 1}</span>
                    <span>
                      {zoneLabels[d.zone] ?? d.zone}
                      {d.note && <span className="text-slate-600"> — {d.note}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {c.notes && (
              <p className="mt-1.5 border-t border-slate-200 pt-1.5">
                <span className="font-semibold">
                  {L("notes").fr} / <bdi className="ar">{L("notes").ar}</bdi> :
                </span>{" "}
                {c.notes}
              </p>
            )}
            {data.photos.length > 0 && (
              <ul className="mt-2 grid grid-cols-4 gap-1.5">
                {data.photos.map(
                  (p, i) =>
                    p.url && (
                      <li key={p.path} className="aspect-[4/3] overflow-hidden rounded bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                        <img src={p.url} alt={`${L("photo").fr} ${i + 1}`} className="size-full object-cover" />
                      </li>
                    ),
                )}
              </ul>
            )}
          </div>
        </div>
      </Section>

      {/* Terms: French and Arabic side by side, never below 8pt */}
      {(termsFr || termsAr) && (
        <section className="mt-3 break-before-auto">
          <h2 className="mb-1 flex justify-between border-b border-slate-300 pb-0.5 text-[9pt] font-bold uppercase">
            <span>{L("terms").fr}</span>
            <span dir="rtl" lang="ar" className="ar normal-case">
              {L("terms").ar}
            </span>
          </h2>
          <div className="grid grid-cols-2 gap-4 text-[8pt] leading-[1.35]">
            <div className="whitespace-pre-line text-justify">{termsFr}</div>
            <div dir="rtl" lang="ar" className="ar whitespace-pre-line text-justify">
              {termsAr}
            </div>
          </div>
        </section>
      )}

      {/* Signatures */}
      <section className="mt-4 grid grid-cols-2 gap-4 break-inside-avoid">
        <div className="rounded border border-slate-300 p-2">
          <p className="flex justify-between text-[8.5pt] font-semibold">
            <span>{L("renterSignature").fr}</span>
            <bdi className="ar">{L("renterSignature").ar}</bdi>
          </p>
          <p className="text-[7.5pt] text-slate-500">
            {L("readApproved").fr} / <bdi className="ar">{L("readApproved").ar}</bdi>
          </p>
          <div className="mt-1 flex h-24 items-center justify-center">
            {data.signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
              <img src={data.signatureUrl} alt={L("renterSignature").fr} className="max-h-full max-w-full object-contain" />
            ) : null}
          </div>
          {c.signed_at && (
            <p className="text-[7.5pt] text-slate-600">
              {c.signer_name} · {L("signedOn").fr} {dayTime(c.signed_at)}
            </p>
          )}
        </div>
        <div className="rounded border border-slate-300 p-2">
          <p className="flex justify-between text-[8.5pt] font-semibold">
            <span>{L("agencySignature").fr}</span>
            <bdi className="ar">{L("agencySignature").ar}</bdi>
          </p>
          <p className="text-[7.5pt] text-slate-500">{company.name}</p>
          <div className="mt-1 flex h-24 items-center justify-center">
            {company.stampUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
              <img src={company.stampUrl} alt={L("agencySignature").fr} className="max-h-full max-w-full object-contain" />
            )}
          </div>
        </div>
      </section>
      <p className="mt-2 text-center text-[7.5pt] text-slate-500">
        {c.number} · {company.name} · {L("copies").fr} / <bdi className="ar">{L("copies").ar}</bdi>
      </p>
    </article>
  );
}

type Bi = { fr: string; ar: string };

function Section({ title, children, className = "" }: { title: Bi; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded border border-slate-300 ${className}`}>
      <h2 className="flex items-center justify-between gap-2 bg-slate-100 px-2 py-1 text-[8.5pt] font-bold uppercase tracking-wide print:bg-slate-100">
        <span>{title.fr}</span>
        <span dir="rtl" lang="ar" className="ar normal-case tracking-normal">
          {title.ar}
        </span>
      </h2>
      <div className="px-2 py-1">{children}</div>
    </section>
  );
}

/** French label | value | Arabic label. */
function Row({ label, value, ltr = false, strong = false }: { label: Bi; value?: string | null; ltr?: boolean; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,auto)_1fr_minmax(0,auto)] items-baseline gap-2 border-b border-dotted border-slate-200 py-[3px] last:border-0">
      <span className="text-[8pt] text-slate-500">{label.fr}</span>
      <span className={`min-w-0 break-words text-center ${strong ? "font-bold" : "font-medium"}`}>
        {value ? ltr ? <bdi dir="ltr">{value}</bdi> : value : <span className="text-slate-300">—</span>}
      </span>
      <span dir="rtl" lang="ar" className="ar text-[8pt] text-slate-500">
        {label.ar}
      </span>
    </div>
  );
}

function StateBox({ title, km, fuel, kmLabel, fuelLabel }: { title: Bi; km: number | null; fuel: number | null; kmLabel: Bi; fuelLabel: Bi }) {
  return (
    <div className="rounded bg-slate-50 p-1.5 text-[8pt] print:bg-slate-50">
      <p className="flex justify-between font-semibold">
        <span>{title.fr}</span>
        <bdi className="ar">{title.ar}</bdi>
      </p>
      <p className="mt-0.5 flex justify-between gap-1">
        <span className="text-slate-500">{kmLabel.fr}</span>
        <span className="font-medium tabular">{km != null ? `${new Intl.NumberFormat("fr-FR").format(km)} km` : "—"}</span>
      </p>
      <p className="mt-0.5 text-slate-500">{fuelLabel.fr}</p>
      <FuelGauge value={fuel} label={fuelLabel.fr} />
    </div>
  );
}
