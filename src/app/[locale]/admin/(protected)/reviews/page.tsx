import { Suspense } from "react";
import Link from "next/link";
import { MessageSquareQuote } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { getMessages } from "@/i18n/messages";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listReviews, reviewCounts } from "@/features/reviews/queries";
import { REVIEW_STATUSES, reviewFiltersSchema } from "@/features/reviews/schemas";
import { ReviewModeration } from "@/features/reviews/components/review-admin";
import { Stars } from "@/features/reviews/components/stars";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function ReviewsPage({ searchParams }: PageProps<"/[locale]/admin/reviews">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reviews searchParams={searchParams} />
    </Suspense>
  );
}

const statusTone = {
  pending: "bg-amber-50 text-amber-800",
  approved: "bg-emerald-50 text-emerald-800",
  rejected: "bg-red-50 text-red-700",
} as const;

async function Reviews({ searchParams }: { searchParams: PageProps<"/[locale]/admin/reviews">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;

  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const filters = reviewFiltersSchema.parse(raw);
  const [rows, counts, m] = await Promise.all([listReviews(filters), reviewCounts(), getMessages(locale)]);
  const messages = { reviews: m.reviews, form: m.form, errors: m.errors };

  const base = `/${locale}/admin/reviews`;
  const stats = [
    { label: t("reviews.status.pending"), value: counts.pending, href: `${base}?status=pending` },
    { label: t("reviews.admin.published"), value: counts.approved, href: `${base}?status=approved` },
    { label: t("reviews.admin.average"), value: counts.average === null ? "—" : `${counts.average} / 5`, href: `${base}?status=approved` },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("reviews.admin.title")}
        description={t("reviews.admin.subtitle")}
        actions={
          <Link href={`/${locale}#reviews-title`} className={buttonVariants({ variant: "secondary" })}>
            {t("reviews.admin.viewOnSite")}
          </Link>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 transition-colors hover:border-gold-300">
            <p className="text-xs text-muted sm:text-sm">{s.label}</p>
            <p className="mt-1 font-display text-xl font-semibold text-ink tabular sm:text-2xl">{s.value}</p>
          </Link>
        ))}
      </div>

      <form className="grid gap-3 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_1fr_auto]">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("reviews.admin.filterStatus")}
          <Select name="status" defaultValue={filters.status}>
            {REVIEW_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`reviews.status.${s}`)}
              </option>
            ))}
            <option value="all">{t("reviews.admin.all")}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
          {t("reviews.admin.filterRating")}
          <Select name="rating" defaultValue={filters.rating ? String(filters.rating) : ""}>
            <option value="">{t("reviews.admin.anyRating")}</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {t("reviews.ratingOutOf", { value: n })}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex items-end">
          <button type="submit" className={buttonVariants({ variant: "secondary", className: "w-full" })}>
            {t("payments.filters.apply")}
          </button>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<MessageSquareQuote aria-hidden className="size-5" />}
          title={t("reviews.admin.empty")}
          text={t("reviews.admin.emptyText")}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Card className={cn(r.status === "rejected" && "bg-slate-50")}>
                <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars rating={r.rating} label={t("reviews.ratingOutOf", { value: r.rating })} />
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", statusTone[r.status])}>
                      {t(`reviews.status.${r.status}`)}
                    </span>
                    <span className="text-sm text-muted">{formatDateTime(r.submitted_at, locale)}</span>
                  </div>
                  <p className="whitespace-pre-line text-slate-800">{r.comment}</p>
                  <p className="text-sm text-slate-600">
                    <span className="font-semibold text-ink">{r.display_name}</span>
                    {r.city && <> · {r.city}</>}
                    {r.reservation?.vehicle && (
                      <>
                        {" "}
                        · {r.reservation.vehicle.brand} {r.reservation.vehicle.model}
                        {!r.vehicle_id && <span className="text-muted"> ({t("reviews.admin.vehicleHidden")})</span>}
                      </>
                    )}
                  </p>
                  <p className="text-xs text-muted">
                    {t("reviews.admin.reservation")}{" "}
                    <Link href={`/${locale}/admin/reservations/${r.reservation_id}`} className="font-medium text-gold-700 hover:underline">
                      <bdi dir="ltr">{r.reservation?.reference}</bdi>
                    </Link>
                    {r.reservation?.customer && <> · {r.reservation.customer.full_name}</>}
                    {r.rejection_reason && <> · {t("reviews.admin.reasonLabel", { reason: r.rejection_reason })}</>}
                  </p>
                  <div className="border-t border-slate-100 pt-3">
                    <ReviewModeration locale={locale} messages={messages} id={r.id} status={r.status} />
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
