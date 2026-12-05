import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Sans_Arabic, Saira } from "next/font/google";
import { localeDirection, locales } from "@/i18n/config";
import { getLocale, getT } from "@/i18n/server";
import { site } from "@/config/site";
import "../globals.css";
import { SITE_URL } from "@/lib/site-url";

const latin = Inter({ subsets: ["latin"], variable: "--font-latin", display: "swap" });
const heading = Saira({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-heading", display: "swap" });
const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getT();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("meta.title"), template: `%s · ${site.name}` },
    description: t("meta.description"),
    // Staff app installed on the phone home screen (see app/manifest.ts).
    appleWebApp: { capable: true, title: "Hidaya Gestion", statusBarStyle: "black" },
    alternates: {
      canonical: `/${locale}`,
      languages: { fr: "/fr", ar: "/ar", en: "/en", "x-default": "/fr" },
    },
    openGraph: {
      type: "website",
      siteName: site.name,
      title: t("meta.title"),
      description: t("meta.description"),
      locale: locale === "ar" ? "ar_MA" : locale === "fr" ? "fr_MA" : "en_GB",
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#101010",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={localeDirection[locale]} className={`${latin.variable} ${heading.variable} ${arabic.variable}`}>
      <body className="min-h-dvh bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
