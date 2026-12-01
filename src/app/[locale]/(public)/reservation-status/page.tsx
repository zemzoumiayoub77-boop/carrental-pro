import { getLocale, getT } from "@/i18n/server";
import { pageMetadata } from "@/features/public/page-meta";
import { StatusLookup } from "@/features/booking/components/status-lookup";
import type { ReservationStatus } from "@/types/database";

export const generateMetadata = () =>
  pageMetadata("/reservation-status", "booking.status.title", "booking.status.metaDescription");

const STATUSES: ReservationStatus[] = ["pending", "confirmed", "rejected", "cancelled", "active", "completed", "no_show"];

export default async function ReservationStatusPage() {
  const locale = await getLocale();
  const t = await getT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("booking.status.title")}</h1>
      <p className="mt-3 text-slate-600">{t("booking.status.lead")}</p>
      <div className="mt-6">
        <StatusLookup
          locale={locale}
          turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
          labels={{
            captchaUnavailable: t("captcha.unavailable"),
            reference: t("booking.status.reference"),
            phone: t("booking.status.phone"),
            submit: t("booking.status.submit"),
            hello: t("booking.status.hello"),
            vehicle: t("booking.summary.vehicle"),
            pickup: t("booking.summary.pickup"),
            return: t("booking.summary.return"),
            total: t("booking.summary.total"),
            statuses: Object.fromEntries(STATUSES.map((s) => [s, t(`status.${s}`)])) as Record<ReservationStatus, string>,
            explain: Object.fromEntries(STATUSES.map((s) => [s, t(`booking.status.explain.${s}`)])) as Record<ReservationStatus, string>,
          }}
        />
      </div>
    </div>
  );
}
