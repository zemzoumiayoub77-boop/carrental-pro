import "server-only";
import { emailButton, emailLayout, detailRows, paragraph } from "@/lib/email-layout.server";
import type { Email } from "@/lib/email.server";
import { formatDateTime, formatMoney, localized, whatsappLink } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import type { Translator } from "@/i18n/translator";
import type { RequestSummary } from "@/features/booking/booking.server";

/**
 * Every transactional e-mail of the platform (Resend). Customers get their
 * own language (the one used on the website, RTL for Arabic); staff alerts
 * are in French. Plain-text versions are always included.
 */

export type EmailCompany = { name: string; whatsapp: string; email: string };

const dirOf = (locale: string) => (locale === "ar" ? "rtl" : "ltr");

function bookingRows(r: RequestSummary, locale: Locale, t: Translator, withDeposit = true): [string, string][] {
  const rows: [string, string][] = [
    [t("booking.summary.reference"), r.reference],
    [t("booking.summary.vehicle"), r.vehicle],
    [t("booking.summary.pickup"), `${formatDateTime(r.startAt, locale)} · ${localized(r.pickup, locale)}`],
    [t("booking.summary.return"), `${formatDateTime(r.endAt, locale)} · ${localized(r.dropoff, locale)}`],
    [t("booking.summary.total"), formatMoney(r.totalMad, locale)],
  ];
  if (withDeposit) rows.push([t("booking.summary.deposit"), formatMoney(r.depositMad, locale)]);
  return rows;
}

function build(opts: {
  to: string;
  subject: string;
  paragraphsBefore: string[];
  rows?: [string, string][];
  paragraphsAfter?: string[];
  button?: { href: string; label: string; variant?: "gold" | "whatsapp" };
  footer: string;
  locale: string;
  company: EmailCompany;
  siteUrl: string;
  replyTo?: string;
}): Email {
  const body = [
    ...opts.paragraphsBefore.map(paragraph),
    opts.rows ? detailRows(opts.rows) : "",
    ...(opts.paragraphsAfter ?? []).map(paragraph),
    opts.button ? emailButton(opts.button.href, opts.button.label, opts.button.variant) : "",
  ].join("");
  const html = emailLayout({
    company: opts.company,
    siteUrl: opts.siteUrl,
    title: opts.subject,
    body,
    dir: dirOf(opts.locale),
    footer: opts.footer,
  });
  const text = [
    ...opts.paragraphsBefore,
    "",
    ...(opts.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    "",
    ...(opts.paragraphsAfter ?? []),
    opts.button ? `${opts.button.label}: ${opts.button.href}` : "",
    "",
    opts.footer,
  ].join("\n");
  return { to: opts.to, subject: opts.subject, html, text, replyTo: opts.replyTo };
}

/** Customer: "we received your request". */
export function requestCustomerEmail(r: RequestSummary, locale: Locale, t: Translator, company: EmailCompany, siteUrl: string): Email | null {
  if (!r.email) return null;
  return build({
    to: r.email,
    subject: t("booking.email.customerSubject", { reference: r.reference }),
    paragraphsBefore: [t("booking.email.customerIntro", { name: r.firstName })],
    rows: bookingRows(r, locale, t),
    paragraphsAfter: [t("booking.email.customerNext")],
    button: {
      href: whatsappLink(company.whatsapp, t("booking.success.waMessage", { reference: r.reference })),
      label: t("emails.whatsapp"),
      variant: "whatsapp",
    },
    footer: t("emails.footer", { company: company.name, reference: r.reference }),
    locale,
    company,
    siteUrl,
    replyTo: company.email,
  });
}

/** Company: "new request to review" (French). */
export function requestStaffEmail(r: RequestSummary, t: Translator, company: EmailCompany, siteUrl: string, to: string): Email {
  return build({
    to,
    subject: t("booking.email.staffSubject", { reference: r.reference, vehicle: r.vehicle }),
    paragraphsBefore: [t("booking.email.staffIntro")],
    rows: bookingRows(r, "fr", t, false),
    button: { href: `${siteUrl.replace(/\/$/, "")}/fr/admin/reservations/${r.id}`, label: t("booking.email.staffCta") },
    footer: t("emails.footerStaff", { company: company.name }),
    locale: "fr",
    company,
    siteUrl,
  });
}

export type StatusKind = "confirmed" | "rejected" | "cancelled";

/** Customer: decision on the request (confirmed / rejected / cancelled). */
export function statusEmail(
  kind: StatusKind,
  r: RequestSummary,
  locale: Locale,
  t: Translator,
  company: EmailCompany,
  siteUrl: string,
  reason?: string | null,
): Email | null {
  if (!r.email) return null;
  const before = [t(`emails.${kind}.intro`, { name: r.firstName })];
  if (kind === "rejected" && reason) before.push(t("emails.rejected.reason", { reason }));
  return build({
    to: r.email,
    subject: t(`emails.${kind}.subject`, { reference: r.reference }),
    paragraphsBefore: before,
    rows: bookingRows(r, locale, t, kind === "confirmed"),
    paragraphsAfter: [t(`emails.${kind}.next`)],
    button: {
      href: whatsappLink(company.whatsapp, t("booking.success.waMessage", { reference: r.reference })),
      label: t("emails.whatsapp"),
      variant: "whatsapp",
    },
    footer: t("emails.footer", { company: company.name, reference: r.reference }),
    locale,
    company,
    siteUrl,
    replyTo: company.email,
  });
}

/** New staff member: personal one-time invitation link. */
export function invitationEmail(
  input: { to: string; name: string; roleLabel: string; link: string },
  locale: Locale,
  t: Translator,
  company: EmailCompany,
  siteUrl: string,
): Email {
  return build({
    to: input.to,
    subject: t("emails.invitation.subject", { company: company.name }),
    paragraphsBefore: [t("emails.invitation.intro", { name: input.name, company: company.name, role: input.roleLabel })],
    button: { href: input.link, label: t("emails.invitation.cta") },
    paragraphsAfter: [t("emails.invitation.expiry")],
    footer: t("emails.footerStaff", { company: company.name }),
    locale,
    company,
    siteUrl,
  });
}
