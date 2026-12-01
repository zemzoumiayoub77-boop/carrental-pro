import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { formatDate, formatDateTime, formatMoney, formatPlate, localized } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { getReceipt } from "@/features/payments/queries";
import { getCompany } from "@/features/public/queries";
import { PrintButton } from "@/features/payments/components/payment-forms";
import { Logo } from "@/components/layout/logo";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function ReceiptPage(props: PageProps<"/[locale]/admin/payments/[id]/receipt">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Receipt {...props} />
    </Suspense>
  );
}

async function Receipt({ params }: PageProps<"/[locale]/admin/payments/[id]/receipt">) {
  await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const { id } = await params;
  const [data, company] = await Promise.all([getReceipt(id), getCompany()]);
  if (!data) notFound();
  const { payment: p, reservation: r } = data;
  const outgoing = p.kind === "refund" || p.kind === "deposit_refund";

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-6 border-b border-slate-100 py-2 text-sm last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end font-medium text-ink">{value}</dd>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link
          href={`/${locale}/admin/reservations/${data.reservationId}#payments`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-ink"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {t("payments.receiptDoc.back")}
        </Link>
        <PrintButton label={t("payments.receiptDoc.print")} />
      </div>

      <article className="rounded-[var(--radius-card)] border border-slate-200 bg-white p-6 sm:p-10 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-gold-500 pb-6">
          <div>
            <Logo variant="ink" className="h-14" />
            <address className="mt-3 text-xs not-italic leading-relaxed text-slate-600">
              {localized(company.address, locale)}
              <br />
              <bdi dir="ltr">{formatPhone(company.phone)}</bdi> · <bdi dir="ltr">{company.email}</bdi>
            </address>
          </div>
          <div className="text-end">
            <h1 className="font-display text-2xl font-semibold text-ink">{t("payments.receiptDoc.title")}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {t("payments.receiptNumber")} <bdi dir="ltr" className="font-semibold text-ink">{p.receiptNumber}</bdi>
            </p>
            <p className="text-sm text-slate-600">{formatDateTime(p.receivedAt, locale)}</p>
          </div>
        </header>

        {p.voidedAt && (
          <p className="mt-6 rounded-[var(--radius-control)] border-2 border-red-600 px-4 py-2 text-center text-sm font-bold text-red-700">
            {t("payments.receiptDoc.voidedBanner", { reason: p.voidReason ?? "" })}
          </p>
        )}

        <div className="my-8 rounded-[var(--radius-card)] bg-ink px-6 py-5 text-center text-white print:bg-white print:text-ink print:ring-2 print:ring-ink">
          <p className="text-xs uppercase tracking-wider text-white/70 print:text-slate-600">
            {t(`payments.kinds.${p.kind}`)} · {t(`payments.methods.${p.method}`)}
          </p>
          <p className="mt-1 font-display text-4xl font-semibold text-gold-400 tabular print:text-ink">
            {outgoing ? "−" : ""}
            {formatMoney(p.amountMad, locale)}
          </p>
        </div>

        <dl>
          {row(t("payments.receiptDoc.receivedFrom"), r.customers?.full_name ?? "—")}
          {r.customers?.phone && row(t("reservations.fields.phone"), <bdi dir="ltr">{formatPhone(r.customers.phone)}</bdi>)}
          {row(t("payments.receiptDoc.forReservation"), <bdi dir="ltr">{r.reference}</bdi>)}
          {row(
            t("reservations.fields.days"),
            t("payments.receiptDoc.period", { from: formatDate(r.start_at, locale), to: formatDate(r.end_at, locale) }),
          )}
          {r.vehicles &&
            row(
              t("payments.receiptDoc.vehicle"),
              <>
                {r.vehicles.brand} {r.vehicles.model} · <bdi dir="ltr">{formatPlate(r.vehicles.plate_number)}</bdi>
              </>,
            )}
          {p.reference && row(t("payments.fields.reference"), <bdi dir="ltr">{p.reference}</bdi>)}
          {p.recordedBy && row(t("payments.recordedBy"), p.recordedBy)}
        </dl>

        <footer className="mt-10 grid gap-8 sm:grid-cols-2">
          <p className="text-xs text-muted">{t("payments.receiptDoc.notInvoice")}</p>
          <div className="text-end">
            <p className="text-xs text-muted">{t("payments.receiptDoc.signature")}</p>
            <div className="mt-2 h-20 rounded-[var(--radius-control)] border border-dashed border-slate-300" />
          </div>
        </footer>
      </article>
    </div>
  );
}
