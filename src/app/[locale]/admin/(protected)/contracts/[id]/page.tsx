import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Printer, UserRound } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { getMessages, getTranslator } from "@/i18n/messages";
import { requireStaff } from "@/lib/auth/dal";
import { formatDate, formatDateTime } from "@/lib/format";
import { IdScanner } from "@/features/reservations/components/id-scanner";
import { getContract } from "@/features/contracts/queries";
import { ContractForm, ContractPhotos, ShareContract, SignaturePad } from "@/features/contracts/components/contract-editor";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function ContractPage(props: PageProps<"/[locale]/admin/contracts/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Contract {...props} />
    </Suspense>
  );
}

async function Contract({ params }: PageProps<"/[locale]/admin/contracts/[id]">) {
  await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const { id } = await params;
  const [data, all] = await Promise.all([getContract(id), getMessages(locale)]);
  if (!data) notFound();
  const { contract: c, reservation: r, customer } = data;
  const messages = { contracts: all.contracts, errors: all.errors, form: all.form, scan: all.scan };
  const common = { locale, messages, contractId: c.id };
  const signed = !!c.signed_at;
  const customerLocale = r.locale === "ar" || r.locale === "en" ? r.locale : "fr";
  const shareT = customerLocale === locale ? t : await getTranslator(customerLocale);
  const shareMessage = shareT("contracts.share.message", { name: customer.full_name.split(" ")[0], number: c.number });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`${t("contracts.title")} ${c.number}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {signed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 aria-hidden className="size-3.5" />
                {t("contracts.card.signed")}
              </span>
            ) : (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                {t("contracts.card.unsigned")}
              </span>
            )}
            <span>
              {customer.full_name} · <bdi dir="ltr">{r.reference}</bdi>
            </span>
          </span>
        }
        back={{ href: `/${locale}/admin/reservations/${r.id}`, label: t("contracts.back") }}
      />

      <div className="flex flex-wrap gap-2">
        <Link href={`/${locale}/admin/contracts/${c.id}/print`} className={buttonVariants({ variant: "dark" })}>
          <Printer aria-hidden />
          {t("contracts.print")}
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <ContractForm
            {...common}
            signed={signed}
            initial={{
              mileage_out: c.mileage_out,
              fuel_out: c.fuel_out,
              mileage_in: c.mileage_in,
              fuel_in: c.fuel_in,
              notes: c.notes,
              damages: c.damages,
              second_driver: c.second_driver ?? {},
            }}
          />
        </div>
        <aside className="flex flex-col gap-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <UserRound aria-hidden className="size-5 text-gold-600" />
                {t("contracts.doc.renter")}
              </CardTitle>
              <Link href={`/${locale}/admin/customers/${customer.id}`} className="text-sm font-medium text-gold-700 hover:underline">
                {t("contracts.renterRecord")}
              </Link>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                {[
                  [t("scan.fields.fullName"), customer.full_name],
                  [
                    customer.id_document_type ? t(`customers.docTypes.${customer.id_document_type}`) : t("scan.fields.docNumber"),
                    customer.id_document_number,
                  ],
                  [t("scan.fields.dob"), customer.date_of_birth ? formatDate(`${customer.date_of_birth}T12:00:00Z`, locale, { day: "2-digit", month: "2-digit", year: "numeric" }) : null],
                  [t("scan.fields.nationality"), customer.nationality],
                  [t("customers.fields.license"), customer.driver_license_number],
                ].map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className={value ? "font-medium text-slate-900" : "text-amber-700"}>
                      {value ? <bdi>{value}</bdi> : t("contracts.missing")}
                    </dd>
                  </div>
                ))}
              </dl>
              {!signed && <IdScanner locale={locale} messages={messages} mode={{ kind: "customer", customerId: customer.id }} compact />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("contracts.sections.photos")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ContractPhotos {...common} photos={data.photos} signed={signed} />
            </CardContent>
          </Card>

          <Card className={signed ? "" : "border-gold-300"}>
            <CardHeader>
              <CardTitle>{t("contracts.sections.signature")}</CardTitle>
            </CardHeader>
            <CardContent>
              {signed ? (
                <div className="flex flex-col gap-2 text-sm">
                  {data.signatureUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL of a private file
                    <img src={data.signatureUrl} alt={t("contracts.sections.signature")} className="h-32 w-full rounded-lg bg-white object-contain ring-1 ring-slate-200" />
                  )}
                  <p className="text-slate-700">
                    {t("contracts.signature.signedBy", { name: c.signer_name ?? "", date: formatDateTime(c.signed_at!, locale) })}
                  </p>
                </div>
              ) : (
                <SignaturePad {...common} defaultName={customer.full_name} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("contracts.sections.share")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ShareContract {...common} phone={customer.whatsapp ?? customer.phone} message={shareMessage} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
