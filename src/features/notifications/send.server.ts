import "server-only";
import { getPublicEnv } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { deliver } from "@/lib/notify.server";
import { sendPush } from "@/lib/push.server";
import { formatMoney } from "@/lib/format";
import { getTranslator } from "@/i18n/messages";
import { isLocale, type Locale } from "@/i18n/config";
import { getCompany } from "@/features/public/queries";
import { getRequestSummary } from "@/features/booking/booking.server";
import { invitationEmail, requestCustomerEmail, requestStaffEmail, statusEmail, type StatusKind } from "./emails.server";

/**
 * High-level notifications, called with after() so they run once the
 * response is sent. Each attempt is recorded in notification_log; nothing
 * here can fail the booking or the staff action.
 */

const siteUrl = () => getPublicEnv().NEXT_PUBLIC_SITE_URL;

/** New website request → customer acknowledgement + company alert. */
export async function notifyNewRequest(reference: string) {
  try {
    const [r, company, fr] = await Promise.all([getRequestSummary(reference), getCompany(), getTranslator("fr")]);
    if (!r) return;
    const locale: Locale = isLocale(r.locale) ? r.locale : "fr";
    const t = await getTranslator(locale);
    const customer = requestCustomerEmail(r, locale, t, company, siteUrl());
    const notifyTo = getServerEnv().NOTIFY_EMAIL ?? company.email;
    const day = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", day: "2-digit", month: "2-digit" }).format(new Date(iso));
    await Promise.all([
      // Staff phones: "Nouvelle demande" notification, opens the request.
      sendPush({
        title: fr("push.newRequestTitle", { reference: r.reference }),
        body: fr("push.newRequestBody", {
          name: r.firstName,
          vehicle: r.vehicle,
          from: day(r.startAt),
          to: day(r.endAt),
          days: r.days,
          total: formatMoney(r.totalMad, "fr"),
        }),
        url: `/fr/admin/reservations/${r.id}`,
        tag: `request-${r.reference}`,
      }),
      customer && deliver(customer, { kind: "request_customer", locale, reservationId: r.id }),
      deliver(requestStaffEmail(r, fr, company, siteUrl(), notifyTo), { kind: "request_staff", locale: "fr", reservationId: r.id }),
    ]);
  } catch (e) {
    console.error("[notify] new request failed", e instanceof Error ? e.message : "error");
  }
}

/** Decision on a booking → customer e-mail (only if they gave an address). */
export async function notifyStatusChange(reference: string, kind: StatusKind) {
  try {
    const [r, company] = await Promise.all([getRequestSummary(reference), getCompany()]);
    if (!r?.email) return;
    const locale: Locale = isLocale(r.locale) ? r.locale : "fr";
    const t = await getTranslator(locale);
    const email = statusEmail(kind, r, locale, t, company, siteUrl(), r.rejectionReason);
    if (email) await deliver(email, { kind, locale, reservationId: r.id });
  } catch (e) {
    console.error("[notify] status change failed", e instanceof Error ? e.message : "error");
  }
}

/** Staff invitation e-mail. Awaited: the owner sees whether it left. */
export async function sendInvitation(input: {
  to: string;
  name: string;
  roleLabel: string;
  link: string;
  locale: Locale;
  staffId: string;
}) {
  const [company, t] = await Promise.all([getCompany(), getTranslator(input.locale)]);
  const email = invitationEmail(
    { to: input.to, name: input.name, roleLabel: input.roleLabel, link: input.link },
    input.locale,
    t,
    company,
    siteUrl(),
  );
  return deliver(email, { kind: "invitation", locale: input.locale, staffId: input.staffId });
}
