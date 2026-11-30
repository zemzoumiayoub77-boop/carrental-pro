import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { CircleCheck } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatDateTime, formatMoney, localized, whatsappLink } from "@/lib/format";
import { getCompany } from "@/features/public/queries";
import { getRequestSummary } from "@/features/booking/booking.server";
import { CONFIRMATION_COOKIE } from "@/features/booking/constants";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("booking.success.title"), robots: { index: false, follow: false } };
}

export default function SuccessPage(props: PageProps<"/[locale]/reserve/success/[reference]">) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-slate-100" />}>
        <Success {...props} />
      </Suspense>
    </div>
  );
}

async function Success({ params }: PageProps<"/[locale]/reserve/success/[reference]">) {
  const locale = await getLocale();
  const t = await getT();
  const { reference: raw } = await params;
  const reference = /^CRP-[2-9A-HJKMNP-Z]{6}$/.test(raw) ? raw : null;
  // Details are shown only to the browser that sent the request (httpOnly cookie).
  const owner = reference && (await cookies()).get(CONFIRMATION_COOKIE)?.value === reference;
  const [summary, company] = await Promise.all([owner ? getRequestSummary(reference) : null, getCompany()]);
  const wa = whatsappLink(company.whatsapp, t("booking.success.waMessage", { reference: reference ?? "" }));

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
        <CircleCheck aria-hidden className="size-9" />
      </span>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("booking.success.title")}</h1>

      {summary ? (
        <>
          <p className="text-lg text-slate-700">{t("booking.success.lead", { name: summary.firstName })}</p>
          <div className="w-full rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 text-start">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-slate-500">{t("booking.summary.reference")}</dt>
              <dd className="font-bold text-slate-900 tabular"><bdi dir="ltr">{summary.reference}</bdi></dd>
              <dt className="text-slate-500">{t("booking.summary.vehicle")}</dt>
              <dd className="font-medium text-slate-900">{summary.vehicle}</dd>
              <dt className="text-slate-500">{t("booking.summary.pickup")}</dt>
              <dd className="text-slate-900">{formatDateTime(summary.startAt, locale)} · {localized(summary.pickup, locale)}</dd>
              <dt className="text-slate-500">{t("booking.summary.return")}</dt>
              <dd className="text-slate-900">{formatDateTime(summary.endAt, locale)} · {localized(summary.dropoff, locale)}</dd>
              <dt className="text-slate-500">{t("booking.summary.total")}</dt>
              <dd className="font-bold text-slate-900 tabular">{formatMoney(summary.totalMad, locale)}</dd>
              <dt className="text-slate-500">{t("booking.summary.deposit")}</dt>
              <dd className="text-slate-900 tabular">{formatMoney(summary.depositMad, locale)}</dd>
            </dl>
          </div>
        </>
      ) : (
        <p className="text-lg text-slate-700">
          {t("booking.success.generic")}{" "}
          {reference && <strong className="tabular"><bdi dir="ltr">{reference}</bdi></strong>}
        </p>
      )}

      <p className="text-slate-600">{t("booking.success.next")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "lg" })}>
          <WhatsAppIcon />
          {t("booking.success.whatsapp")}
        </a>
        <Link href={`/${locale}/reservation-status`} className={buttonVariants({ variant: "secondary", size: "lg" })}>
          {t("booking.success.track")}
        </Link>
      </div>
      <Link href={`/${locale}`} className="text-sm text-brand-700 hover:underline">
        {t("booking.success.home")}
      </Link>
    </div>
  );
}
