import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, FileSignature, Phone, Printer, TriangleAlert, UserX } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { companyParts } from "@/lib/datetime";
import { formatDate, formatDateTime, formatMoney, formatPlate, localized, whatsappLink } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { getReservation } from "@/features/reservations/queries";
import { getReservationPayments } from "@/features/payments/queries";
import { PaymentsCard } from "@/features/payments/components/payments-card";
import { getReservationNotifications } from "@/features/notifications/queries";
import { NotificationStatus } from "@/features/notifications/components/notification-status";
import { operationsMessages } from "@/features/reservations/messages";
import { getMessages } from "@/i18n/messages";
import { getCompany } from "@/features/public/queries";
import { getReservationReviewState } from "@/features/reviews/queries";
import { getContractSummary } from "@/features/contracts/queries";
import { createContractAction } from "@/features/contracts/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { ReviewLinkCard } from "@/features/reviews/components/review-admin";
import { Stars } from "@/features/reviews/components/stars";
import { NotesForm, RescheduleForm, ReservationActions } from "@/features/reservations/components/reservation-forms";
import { Alert } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

export default function ReservationPage(props: PageProps<"/[locale]/admin/reservations/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reservation {...props} />
    </Suspense>
  );
}

const DONE = ["confirmed", "rejected", "cancelled", "active", "completed", "no_show", "rescheduled", "created"] as const;

async function Reservation({ params, searchParams }: PageProps<"/[locale]/admin/reservations/[id]">) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const { id } = await params;
  const query = await searchParams;
  const [r, messages] = await Promise.all([getReservation(id), operationsMessages(locale)]);
  if (!r) notFound();
  const [ledger, emails, reviewState, reviewMessages, company, contract] = await Promise.all([
    getReservationPayments(r.id),
    getReservationNotifications(r.id),
    r.status === "completed" ? getReservationReviewState(r.id) : null,
    r.status === "completed" ? getMessages(locale) : null,
    r.status === "completed" ? getCompany() : null,
    getContractSummary(r.id),
  ]);
  const canContract = r.status === "confirmed" || r.status === "active" || r.status === "completed";
  const nowParts = companyParts(new Date().toISOString());

  const c = r.customer;
  const firstName = c.full_name.split(" ")[0];
  const vehicle = `${r.vehicle.brand} ${r.vehicle.model} ${r.vehicle.year}`;
  const waKey = r.status === "pending" ? "pending" : r.status === "confirmed" ? "confirmed" : r.status === "rejected" ? "rejected" : "other";
  const wa = whatsappLink(
    c.whatsapp ?? c.phone,
    t(`reservations.wa.${waKey}`, {
      name: firstName,
      reference: r.reference,
      vehicle,
      from: formatDateTime(r.start_at, locale),
      to: formatDateTime(r.end_at, locale),
    }),
  );
  const start = companyParts(r.start_at);
  const end = companyParts(r.end_at);
  const done = DONE.find((d) => d === query.done);
  const paymentDone = query.done === "payment" ? "payments.recorded" : query.done === "voided" ? "payments.voidedDone" : null;
  const row = (label: string, value: React.ReactNode) => (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={r.reference}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
            <span>{t(`sources.${r.source}`)}</span>
            <span aria-hidden>·</span>
            <span>
              {t("reservations.fields.createdAt")} {formatDateTime(r.created_at, locale)}
            </span>
          </span>
        }
        back={{ href: `/${locale}/admin/reservations`, label: t("reservations.back") }}
      />

      {done && <Alert tone="success">{t(`reservations.done.${done}`)}</Alert>}
      {paymentDone && <Alert tone="success">{t(paymentDone)}</Alert>}
      {query.error === "contract" && <Alert>{t("contracts.createFailed")}</Alert>}
      {query.error === "contract" && <Alert>{t("contracts.createFailed")}</Alert>}
      {r.conflict && (
        <Alert tone="warning">
          <span className="flex gap-2">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("reservations.conflict")}
          </span>
        </Alert>
      )}
      {c.is_blacklisted && (
        <Alert>
          <span className="flex gap-2">
            <UserX aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("reservations.blacklisted", { reason: c.blacklist_reason ?? "—" })}
          </span>
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>{t("reservations.sections.customer")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link href={`/${locale}/admin/customers/${c.id}`} className="font-display text-lg font-semibold text-ink hover:text-gold-700">
                  {c.full_name}
                </Link>
                <div className="flex flex-wrap gap-2">
                  <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "sm" })}>
                    <WhatsAppIcon />
                    {t("reservations.action.whatsapp")}
                  </a>
                  <a href={`tel:${c.phone}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                    <Phone aria-hidden />
                    {t("reservations.action.call")}
                  </a>
                </div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                {row(t("reservations.fields.phone"), <bdi dir="ltr" className="whitespace-nowrap">{formatPhone(c.phone)}</bdi>)}
                {c.email && row(t("reservations.fields.email"), <bdi dir="ltr" className="break-all">{c.email}</bdi>)}
                {c.date_of_birth && row(t("reservations.fields.dob"), formatDate(`${c.date_of_birth}T12:00:00Z`, locale, { day: "numeric", month: "long", year: "numeric" }))}
                {c.license_issued_on && row(t("reservations.fields.license"), formatDate(`${c.license_issued_on}T12:00:00Z`, locale, { month: "long", year: "numeric" }))}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("reservations.sections.rental")}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                {row(t("reservations.fields.vehicle"), (
                  <Link href={`/${locale}/admin/vehicles/${r.vehicle.id}`} className="hover:text-gold-700">
                    {vehicle} · <bdi dir="ltr" className="text-muted">{formatPlate(r.vehicle.plate_number)}</bdi>
                  </Link>
                ))}
                {row(t("reservations.fields.pickup"), `${formatDateTime(r.start_at, locale)} · ${localized(r.pickup?.name, locale)}`)}
                {row(t("reservations.fields.return"), `${formatDateTime(r.end_at, locale)} · ${localized(r.dropoff?.name, locale)}`)}
                {row(t("reservations.fields.days"), t("admin.dashboard.days", { count: r.rental_days }))}
                {r.flight_number && row(t("reservations.fields.flight"), <bdi dir="ltr">{r.flight_number}</bdi>)}
                {r.customer_message && row(t("reservations.fields.message"), <span className="whitespace-pre-line font-normal">{r.customer_message}</span>)}
                {r.rejection_reason && row(t("reservations.fields.rejection"), r.rejection_reason)}
                {r.terms_version && row(t("notifications.termsAccepted"), <bdi dir="ltr" className="font-normal">{r.terms_version}</bdi>)}
                {r.decidedBy && row(t("reservations.fields.decidedBy"), `${r.decidedBy} · ${r.decided_at ? formatDateTime(r.decided_at, locale) : ""}`)}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("reservations.sections.price")}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-1.5 text-sm">
                <PriceRow label={t("reservations.fields.rental", { days: r.rental_days, rate: formatMoney(Number(r.daily_rate_mad), locale) })} value={formatMoney(Number(r.subtotal_mad), locale)} />
                {Number(r.discount_mad) > 0 && <PriceRow label={t("reservations.fields.discount")} value={`−${formatMoney(Number(r.discount_mad), locale)}`} />}
                {r.extras.map((x, i) => (
                  <PriceRow key={i} label={`${localized(x.extras?.name, locale)} × ${x.quantity}`} value={formatMoney(Number(x.total_mad), locale)} />
                ))}
                {Number(r.fees_mad) > 0 && <PriceRow label={t("reservations.fields.fees")} value={formatMoney(Number(r.fees_mad), locale)} />}
                <div className="mt-1 flex items-baseline justify-between border-t border-slate-100 pt-2">
                  <dt className="font-semibold text-ink">{t("reservations.fields.total")}</dt>
                  <dd className="font-display text-xl font-semibold text-gold-700 tabular">{formatMoney(Number(r.total_mad), locale)}</dd>
                </div>
                <PriceRow label={t("reservations.fields.deposit")} value={formatMoney(Number(r.deposit_mad), locale)} muted />
              </dl>
            </CardContent>
          </Card>

          {ledger.summary && (
            <PaymentsCard
              locale={locale}
              t={t}
              messages={messages}
              reservationId={r.id}
              summary={ledger.summary}
              payments={ledger.payments}
              canVoid={hasRole(staff, ROLES.managers)}
              canRecord={r.status !== "rejected"}
              today={nowParts.date}
              now={nowParts.time}
            />
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t("notifications.reservationTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {!c.email && <p className="text-muted">{t("notifications.noCustomerEmail")}</p>}
              {emails.length === 0 ? (
                c.email && <p className="text-muted">{t("notifications.none")}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {emails.map((n) => (
                    <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{t(`notifications.kinds.${n.kind}`)}</p>
                        <p className="text-xs text-muted">
                          {formatDateTime(n.created_at, locale)} · <bdi dir="ltr" className="break-all">{n.recipient}</bdi>
                          {n.error && <> · <bdi dir="ltr">{n.error}</bdi></>}
                        </p>
                      </div>
                      <NotificationStatus status={n.status} label={t(`notifications.status.${n.status}`)} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("reservations.sections.history")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative flex flex-col gap-4 border-s border-slate-200 ps-5">
                {r.history.map((h, i) => (
                  <li key={i} className="relative">
                    <span aria-hidden className="absolute -start-[1.6rem] top-1 size-2.5 rounded-full bg-gold-500 ring-4 ring-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={h.to_status} label={t(`status.${h.to_status}`)} />
                      <span className="text-xs text-muted">{formatDateTime(h.created_at, locale)}</span>
                      {h.by && <span className="text-xs text-muted">· {h.by}</span>}
                    </div>
                    {h.note && <p className="mt-1 text-sm text-slate-700">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-5">
          <Card className="border-gold-300">
            <CardHeader>
              <CardTitle>{t("reservations.sections.actions")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ReservationActions locale={locale} messages={messages} id={r.id} status={r.status} />
            </CardContent>
          </Card>

<Card>
            <CardHeader>
              <CardTitle>{t("contracts.card.title")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {contract ? (
                <>
                  <p className="flex flex-wrap items-center gap-2">
                    <bdi dir="ltr" className="font-semibold text-ink">{contract.number}</bdi>
                    {contract.signed_at ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 aria-hidden className="size-3.5" />
                        {t("contracts.card.signed")}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        {t("contracts.card.unsigned")}
                      </span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/${locale}/admin/contracts/${contract.id}`} className={buttonVariants({ size: "sm" })}>
                      <FileSignature aria-hidden />
                      {t("contracts.card.open")}
                    </Link>
                    <Link href={`/${locale}/admin/contracts/${contract.id}/print`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                      <Printer aria-hidden />
                      {t("contracts.print")}
                    </Link>
                  </div>
                </>
              ) : canContract ? (
                <form action={createContractAction} className="flex flex-col gap-2">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="reservation_id" value={r.id} />
                  <p className="text-slate-600">{t("contracts.card.lead")}</p>
                  <SubmitButton size="sm">
                    <FileSignature aria-hidden />
                    {t("contracts.card.create")}
                  </SubmitButton>
                </form>
              ) : (
                <p className="text-muted">{t("contracts.card.notConfirmed")}</p>
              )}
            </CardContent>
          </Card>

          {reviewState && reviewMessages && company && (
            <Card>
              <CardHeader>
                <CardTitle>{t("reviews.link.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                {reviewState.review ? (
                  <div className="flex flex-col gap-2 text-sm">
                    <p className="flex flex-wrap items-center gap-2 text-slate-700">
                      <Stars rating={reviewState.review.rating} label={t("reviews.ratingOutOf", { value: reviewState.review.rating })} />
                      {t(`reviews.status.${reviewState.review.status}`)}
                    </p>
                    {hasRole(staff, ROLES.managers) && (
                      <Link href={`/${locale}/admin/reviews?status=all`} className="font-medium text-gold-700 hover:underline">
                        {t("reviews.link.viewReview")}
                      </Link>
                    )}
                  </div>
                ) : (
                  <ReviewLinkCard
                    locale={locale}
                    messages={{ reviews: reviewMessages.reviews, errors: reviewMessages.errors, form: reviewMessages.form }}
                    reservationId={r.id}
                    customerLocale={r.locale}
                    customerName={firstName}
                    company={company.name}
                    hasLink={!!reviewState.invite && !reviewState.invite.used_at}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {(r.status === "pending" || r.status === "confirmed") && (
            <Card>
              <CardHeader>
                <CardTitle>{t("reservations.sections.reschedule")}</CardTitle>
              </CardHeader>
              <CardContent>
                <RescheduleForm
                  locale={locale}
                  messages={messages}
                  id={r.id}
                  from={start.date}
                  fromTime={start.time}
                  to={end.date}
                  toTime={end.time}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t("reservations.sections.notes")}</CardTitle>
            </CardHeader>
            <CardContent>
              <NotesForm locale={locale} messages={messages} id={r.id} notes={r.internal_notes} flight={r.flight_number} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function PriceRow({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${muted ? "text-muted" : "text-slate-700"}`}>
      <dt>{label}</dt>
      <dd className="font-medium tabular">{value}</dd>
    </div>
  );
}
