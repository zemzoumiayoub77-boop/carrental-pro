import Link from "next/link";
import { Mail, MapPin, Menu, Phone } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { localized, whatsappLink } from "@/lib/format";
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

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href={base} aria-label={company.name}>
            <Logo />
          </Link>
          <nav aria-label={t("nav.menu")} className="hidden items-center gap-6 text-sm font-medium text-slate-700 lg:flex">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-brand-700">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LocaleSwitcher current={locale} label={t("common.language")} className="hidden sm:flex" />
            <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "sm" })}>
              <WhatsAppIcon />
              <span>{t("nav.reserve")}</span>
            </a>
            {/* Mobile menu: native disclosure, works without JavaScript */}
            <details className="group relative lg:hidden">
              <summary
                className="grid size-10 cursor-pointer list-none place-items-center rounded-lg text-slate-700 hover:bg-slate-100 [&::-webkit-details-marker]:hidden"
                aria-label={t("common.openMenu")}
              >
                <Menu aria-hidden className="size-5" />
              </summary>
              <div className="absolute end-0 top-12 w-64 rounded-[var(--radius-card)] border border-slate-200 bg-white p-2 shadow-[var(--shadow-raised)]">
                <nav aria-label={t("nav.menu")} className="flex flex-col">
                  {nav.map((item) => (
                    <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2.5 font-medium text-slate-800 hover:bg-slate-100">
                      {item.label}
                    </Link>
                  ))}
                </nav>
                <div className="mt-2 border-t border-slate-100 pt-2 sm:hidden">
                  <LocaleSwitcher current={locale} label={t("common.language")} className="justify-center" />
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      <main id="main">{children}</main>

      <footer className="bg-brand-950 text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Logo inverted />
            <p className="text-sm text-slate-400">{t("meta.description")}</p>
            {social.length > 0 && (
              <div className="flex gap-3 pt-1">
                {social.map(({ href, label, Icon }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="rounded-full bg-white/10 p-2 hover:bg-white/20">
                    <Icon className="size-5" />
                  </a>
                ))}
                <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="rounded-full bg-white/10 p-2 hover:bg-white/20">
                  <WhatsAppIcon className="size-5" />
                </a>
              </div>
            )}
          </div>
          <div>
            <h2 className="mb-3 text-sm font-semibold text-white">{t("footer.contact")}</h2>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2">
                <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>{localized(company.address, locale)}</span>
              </li>
              <li className="flex gap-2">
                <Phone aria-hidden className="mt-0.5 size-4 shrink-0" />
                <a href={`tel:${company.phone}`} className="hover:text-white">
                  <bdi dir="ltr">{company.phone}</bdi>
                </a>
              </li>
              <li className="flex gap-2">
                <Mail aria-hidden className="mt-0.5 size-4 shrink-0" />
                <a href={`mailto:${company.email}`} className="hover:text-white">
                  {company.email}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-sm font-semibold text-white">{t("footer.hours")}</h2>
            <ul className="space-y-2 text-sm">
              <li>{t("footer.weekdays")}</li>
              <li>{t("footer.sunday")}</li>
              <li>{t("footer.airport")}</li>
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-sm font-semibold text-white">{t("footer.links")}</h2>
            <ul className="space-y-2 text-sm">
              <li><Link href={`${base}/fleet`} className="hover:text-white">{t("nav.fleet")}</Link></li>
              <li><Link href={`${base}/faq`} className="hover:text-white">{t("nav.faq")}</Link></li>
              <li><Link href={`${base}/reservation-status`} className="hover:text-white">{t("nav.track")}</Link></li>
              <li><Link href={`${base}/terms`} className="hover:text-white">{t("legal.terms.title")}</Link></li>
              <li><Link href={`${base}/privacy`} className="hover:text-white">{t("legal.privacy.title")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500">
            <p>
              © {company.name}. {t("footer.rights")}
            </p>
            <Link href={`${base}/admin`} className="hover:text-slate-300" rel="nofollow">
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
        className="fixed bottom-5 end-5 z-40 grid size-14 place-items-center rounded-full bg-whatsapp text-white shadow-[var(--shadow-raised)] transition-transform hover:scale-105"
      >
        <WhatsAppIcon className="size-7" />
      </a>
    </>
  );
}
