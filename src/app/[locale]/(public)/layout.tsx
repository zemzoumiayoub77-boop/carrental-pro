import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/format";
import { Logo } from "@/components/layout/logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { buttonVariants } from "@/components/ui/button";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/shared/brand-icons";

export default async function PublicLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  const t = await getT();
  const wa = whatsappLink(site.whatsapp, t("whatsapp.defaultMessage"));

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
          <Link href={`/${locale}`} aria-label={site.name}>
            <Logo />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-700 md:flex">
            <Link href={`/${locale}`} className="hover:text-brand-700">
              {t("nav.home")}
            </Link>
            <a href="#why" className="hover:text-brand-700">
              {t("home.trustTitle")}
            </a>
            <a href="#contact" className="hover:text-brand-700">
              {t("nav.contact")}
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <LocaleSwitcher current={locale} label={t("common.language")} className="hidden sm:flex" />
            <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp", size: "sm" })}>
              <WhatsAppIcon />
              <span>{t("nav.reserve")}</span>
            </a>
          </div>
        </div>
        <div className="flex justify-center border-t border-slate-100 py-1.5 sm:hidden">
          <LocaleSwitcher current={locale} label={t("common.language")} />
        </div>
      </header>

      <main id="main">{children}</main>

      <footer id="contact" className="bg-brand-950 text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Logo inverted />
            <p className="text-sm text-slate-400">{t("meta.description")}</p>
          </div>
          <div>
            <h2 className="mb-3 text-sm font-semibold text-white">{t("footer.contact")}</h2>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2">
                <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>{site.address[locale]}</span>
              </li>
              <li className="flex gap-2">
                <Phone aria-hidden className="mt-0.5 size-4 shrink-0" />
                <a href={`tel:${site.phone}`} className="hover:text-white">
                  <bdi dir="ltr">{site.phone.replace(/^\+212/, "+212 ")}</bdi>
                </a>
              </li>
              <li className="flex gap-2">
                <Mail aria-hidden className="mt-0.5 size-4 shrink-0" />
                <a href={`mailto:${site.email}`} className="hover:text-white">
                  {site.email}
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
            <h2 className="mb-3 text-sm font-semibold text-white">{t("footer.follow")}</h2>
            <div className="flex gap-3">
              <a href={site.social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="rounded-full bg-white/10 p-2 hover:bg-white/20">
                <InstagramIcon className="size-5" />
              </a>
              <a href={site.social.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="rounded-full bg-white/10 p-2 hover:bg-white/20">
                <FacebookIcon className="size-5" />
              </a>
              <a href={site.social.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="rounded-full bg-white/10 p-2 hover:bg-white/20">
                <TikTokIcon className="size-5" />
              </a>
              <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="rounded-full bg-white/10 p-2 hover:bg-white/20">
                <WhatsAppIcon className="size-5" />
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500">
            <p>
              © {site.name}. {t("footer.rights")}
            </p>
            <Link href={`/${locale}/admin`} className="hover:text-slate-300" rel="nofollow">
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
