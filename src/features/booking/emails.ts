import { esc, type Email } from "@/lib/email.server";
import { formatDateTime, formatMoney, localized, whatsappLink } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import type { Translator } from "@/i18n/translator";
import type { RequestSummary } from "./booking.server";

type Company = { name: string; whatsapp: string; email: string };

function layout(company: Company, title: string, body: string, dir: "ltr" | "rtl") {
  return `<!doctype html><html dir="${dir}"><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#101010">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#101010;color:#C6A15B;border-bottom:2px solid #C6A15B;border-radius:12px 12px 0 0;letter-spacing:.04em;padding:18px 24px;font-weight:bold;font-size:18px">${esc(company.name)}</div>
<div style="background:#fff;border-radius:0 0 12px 12px;padding:24px">
<h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>${body}</div></div></body></html>`;
}

function rows(items: [string, string][]) {
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0">${items
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:#777777;font-size:14px">${esc(k)}</td><td style="padding:6px 0;font-weight:bold;font-size:14px">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Acknowledgement sent to the customer in their language. */
export function customerEmail(r: RequestSummary, locale: Locale, t: Translator, company: Company): Email | null {
  if (!r.email) return null;
  const items: [string, string][] = [
    [t("booking.summary.reference"), r.reference],
    [t("booking.summary.vehicle"), r.vehicle],
    [t("booking.summary.pickup"), `${formatDateTime(r.startAt, locale)} · ${localized(r.pickup, locale)}`],
    [t("booking.summary.return"), `${formatDateTime(r.endAt, locale)} · ${localized(r.dropoff, locale)}`],
    [t("booking.summary.total"), formatMoney(r.totalMad, locale)],
    [t("booking.summary.deposit"), formatMoney(r.depositMad, locale)],
  ];
  const wa = whatsappLink(company.whatsapp, t("booking.success.waMessage", { reference: r.reference }));
  const subject = t("booking.email.customerSubject", { reference: r.reference });
  const intro = t("booking.email.customerIntro", { name: r.firstName });
  const next = t("booking.email.customerNext");
  const html = layout(
    company,
    subject,
    `<p>${esc(intro)}</p>${rows(items)}<p>${esc(next)}</p>
<p><a href="${esc(wa)}" style="display:inline-block;background:#25d366;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">${esc(t("booking.success.whatsapp"))}</a></p>`,
    locale === "ar" ? "rtl" : "ltr",
  );
  const text = [intro, "", ...items.map(([k, v]) => `${k}: ${v}`), "", next, wa].join("\n");
  return { to: r.email, subject, html, text, replyTo: company.email };
}

/** Alert sent to the company (always in French, the back-office language). */
export function staffEmail(r: RequestSummary, t: Translator, company: Company, adminUrl: string, to: string): Email {
  const items: [string, string][] = [
    [t("booking.summary.reference"), r.reference],
    [t("booking.summary.vehicle"), r.vehicle],
    [t("booking.summary.pickup"), `${formatDateTime(r.startAt, "fr")} · ${localized(r.pickup, "fr")}`],
    [t("booking.summary.return"), `${formatDateTime(r.endAt, "fr")} · ${localized(r.dropoff, "fr")}`],
    [t("booking.summary.total"), formatMoney(r.totalMad, "fr")],
  ];
  const subject = t("booking.email.staffSubject", { reference: r.reference, vehicle: r.vehicle });
  const html = layout(
    company,
    subject,
    `<p>${esc(t("booking.email.staffIntro"))}</p>${rows(items)}
<p><a href="${esc(adminUrl)}" style="display:inline-block;background:#C6A15B;color:#101010;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">${esc(t("booking.email.staffCta"))}</a></p>`,
    "ltr",
  );
  const text = [t("booking.email.staffIntro"), "", ...items.map(([k, v]) => `${k}: ${v}`), "", adminUrl].join("\n");
  return { to, subject, html, text };
}
