import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getPublicVehicles } from "@/features/public/queries";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const PAGES = ["", "/fleet", "/about", "/contact", "/faq", "/terms", "/terms-of-use", "/privacy", "/cookies", "/reservation-status"];

/** Every public page in fr/ar/en, each entry listing its translations (hreflang). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const vehicles = await getPublicVehicles();
  const paths = [...PAGES, ...vehicles.map((v) => `/fleet/${v.slug}`)];

  return paths.flatMap((path) =>
    locales.map((locale) => ({
      url: `${SITE}/${locale}${path}`,
      changeFrequency: path.startsWith("/fleet") ? ("daily" as const) : ("monthly" as const),
      priority: path === "" ? 1 : path.startsWith("/fleet") ? 0.8 : 0.5,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${SITE}/${l}${path}`])) },
    })),
  );
}
