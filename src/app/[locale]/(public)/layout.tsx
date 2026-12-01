import Link from "next/link";
import { CalendarCheck, Mail, MapPin, Menu, Phone } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { localized, whatsappLink } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { getCompany } from "@/features/public/queries";
import { Logo } from "@/components/layout/logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { buttonVariants } from "@/components/ui/button";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/shared/brand-icons";

export default async function PublicLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  const t = await getT();
  const company = await getCompany();
  const wa = whatsappLink(company.whatsapp, t("whatsapp.defaultMessage"));
  const base = `/${locale}`;
  const nav = [
    { href: base, label: t("nav.home") },
    { href: `${base}/fleet`, label: t("nav.fleet") },
    { href: `${base}/about`, label: t("nav.about") },
    { href: `${base}/faq`, label: t("nav.faq") },
    { href: `${base}/contact`, label: t("nav.contact") },
  ];
  const social = [
    { href: company.social.instagram, label: "Instagram", Icon: InstagramIcon },
    { href: company.social.facebook, label: "Facebook", Icon: FacebookIcon },
    { href: company.social.tiktok, label: "TikTok", Icon: TikTokIcon },
  ].filter((s): s is typeof s & { href: string } => !!s.href);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        {t("common.skipToContent")}
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 text-white backdrop-blur">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={base} aria-label={company.name} className="shrink-0">
            <Logo className="h-10 sm:h-11" priority />
          </Link>
          <nav aria-label={t("nav.menu")} className="hidden items-center gap-8 text-sm font-medium lg:flex">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="text-white/80 transition-colors hover:text-gold-400">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LocaleSwitcher current={locale} label={t("common.language")} tone="dark" className="hidden sm:flex" />
            <Link href={`${base}/fleet`} className={buttonVariants({ size: "sm", className: "hidden sm:inline-flex" })}>
              <CalendarCheck aria-hidden />
              {t("nav.reserve")}
            </Link>
            {/* Mobile menu: native disclosure, works without JavaScript */}
            <details className="group relative lg:hidden">
              <summary
                className="grid size-10 cursor-pointer list-none place-items-center rounded-md text-white hover:bg-white/10 [&::-webkit-details-marker]:hidden"
                aria-label={t("common.openMenu")}
              >
                <Menu aria-hidden className="size-5" />
              </summary>
              <div className="absolute end-0 top-12 w-72 rounded-[var(--radius-card)] border border-white/10 bg-ink p-2 shadow-[var(--shadow-raised)]">
                <nav aria-label={t("nav.menu")} className="flex flex-col">
                  {nav.map((item) => (
                    <Link key={item.href} href={item.href} className="rounded-md px-3 py-2.5 font-medium text-white/90 hover:bg-white/5 hover:text-gold-400">
                      {item.label}
                    </Link>
                  ))}
                </nav>
                <Link href={`${base}/fleet`} className={buttonVariants({ className: "mt-2 w-full" })}>
                  <CalendarCheck aria-hidden />
                  {t("nav.reserve")}
                </Link>
                <div className="mt-2 border-t border-white/10 pt-2 sm:hidden">
                  <LocaleSwitcher current={locale} label={t("common.language")} tone="dark" className="justify-center" />
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      <main id="main">{children}</main>

      <footer className="bg-ink text-white/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="space-y-4">
            <Logo className="h-12" />
            <p className="text-sm leading-relaxed text-white/60">{t("meta.description")}</p>
            <div className="flex gap-2 pt-1">
              {social.map(({ href, label, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="rounded-full border border-white/15 p-2 text-white/80 hover:border-gold-500 hover:text-gold-400">
                  <Icon className="size-5" />
                </a>
              ))}
              <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="rounded-full border border-white/15 p-2 text-white/80 hover:border-gold-500 hover:text-gold-400">
                <WhatsAppIcon className="size-5" />
              </a>
            </div>
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gold-400">{t("footer.contact")}</h2>
            <ul className="space-y-3 text-sm">
              <li className="flex gap-2.5">
                <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-500" />
                <span>{localized(company.address, locale)}</span>
              </li>
              <li className="flex gap-2.5">
                <Phone aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-500" />
                <a href={`tel:${company.phone}`} className="hover:text-white">
                  <bdi dir="ltr">{formatPhone(company.phone)}</bdi>
                </a>
              </li>
              <li className="flex gap-2.5">
                <WhatsAppIcon className="mt-0.5 size-4 shrink-0 text-gold-500" />
                <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  <bdi dir="ltr">{formatPhone(company.whatsapp)}</bdi>
                </a>
              </li>
              <li className="flex gap-2.5">
                <Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-500" />
                <a href={`mailto:${company.email}`} className="break-all hover:text-white">
                  {company.email}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gold-400">{t("footer.hours")}</h2>
            <ul className="space-y-2 text-sm">
              {company.hours.length > 0 ? (
                company.hours.map((line, i) => <li key={i}>{localized(line, locale)}</li>)
              ) : (
                <>
                  <li>{t("footer.weekdays")}</li>
                  <li>{t("footer.sunday")}</li>
                  <li>{t("footer.airport")}</li>
                </>
              )}
            </ul>
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gold-400">{t("footer.links")}</h2>
            <ul className="space-y-2 text-sm">
              <li><Link href={`${base}/fleet`} className="hover:text-white">{t("nav.fleet")}</Link></li>
              <li><Link href={`${base}/faq`} className="hover:text-white">{t("nav.faq")}</Link></li>
              <li><Link href={`${base}/reservation-status`} className="hover:text-white">{t("nav.track")}</Link></li>
              <li><Link href={`${base}/terms`} className="hover:text-white">{t("legal.links.rental")}</Link></li>
              <li><Link href={`${base}/terms-of-use`} className="hover:text-white">{t("legal.links.terms")}</Link></li>
              <li><Link href={`${base}/privacy`} className="hover:text-white">{t("legal.links.privacy")}</Link></li>
              <li><Link href={`${base}/cookies`} className="hover:text-white">{t("legal.links.cookies")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-white/45 sm:px-6">
            <p>
              © {company.name}. {t("footer.rights")}
            </p>
            <Link href={`${base}/admin`} className="hover:text-white/80" rel="nofollow">
              {t("footer.staff")}
            </Link>
          </div>
        </div>
      </footer>

      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("whatsapp.floating")}
        className="fixed bottom-5 end-5 z-40 grid size-14 place-items-center rounded-full border border-gold-500/40 bg-ink text-gold-400 shadow-[var(--shadow-raised)] transition-transform hover:scale-105"
      >
        <WhatsAppIcon className="size-7" />
      </a>
    </>
  );
}
