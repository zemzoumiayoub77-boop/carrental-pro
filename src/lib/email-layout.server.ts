import "server-only";
import { esc } from "./email.server";

/**
 * Hidaya Prestige Car e-mail shell: black header with the gold logo, white
 * card, gold accents. Inline styles only (e-mail clients ignore <style>).
 * The logo is loaded from the public site; `alt` keeps the name readable
 * when images are blocked.
 */
export function emailLayout(opts: {
  company: { name: string };
  siteUrl: string;
  title: string;
  body: string;
  dir: "ltr" | "rtl";
  footer: string;
}) {
  const logo = `${opts.siteUrl.replace(/\/$/, "")}/brand/hidaya-logo-gold.png`;
  const align = opts.dir === "rtl" ? "right" : "left";
  return `<!doctype html><html dir="${opts.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#101010;text-align:${align}">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#101010;border-bottom:3px solid #C6A15B;border-radius:12px 12px 0 0;padding:20px 24px;text-align:center">
<img src="${esc(logo)}" alt="${esc(opts.company.name)}" width="180" style="display:inline-block;max-width:180px;height:auto;border:0;color:#C6A15B;font-weight:bold;font-size:18px">
</div>
<div style="background:#ffffff;border-radius:0 0 12px 12px;padding:28px 24px">
<h1 style="font-size:20px;line-height:1.3;margin:0 0 16px;color:#101010">${esc(opts.title)}</h1>
${opts.body}
</div>
<p style="font-size:12px;color:#777777;margin:16px 8px;line-height:1.5">${esc(opts.footer)}</p>
</div></body></html>`;
}

export function detailRows(items: [string, string][]) {
  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0;border-top:1px solid #eeeeee">${items
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 0;color:#777777;font-size:14px;border-bottom:1px solid #eeeeee">${esc(k)}</td><td style="padding:8px 0;font-weight:bold;font-size:14px;border-bottom:1px solid #eeeeee">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

export function emailButton(href: string, label: string, variant: "gold" | "whatsapp" = "gold") {
  const style =
    variant === "gold"
      ? "background:#C6A15B;color:#101010"
      : "background:#25d366;color:#ffffff";
  return `<p style="margin:20px 0"><a href="${esc(href)}" style="display:inline-block;${style};text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">${esc(label)}</a></p>`;
}

export function paragraph(text: string) {
  return `<p style="font-size:15px;line-height:1.55;margin:0 0 12px">${esc(text)}</p>`;
}
