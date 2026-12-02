import type { MetadataRoute } from "next";
import { appEnv } from "@/lib/app-env";
import { SITE_URL } from "@/lib/site-url";

/**
 * Only the real production site may be indexed. Development, staging and
 * Vercel preview deployments (demo data) tell every crawler to stay away.
 */
export default function robots(): MetadataRoute.Robots {
  if (appEnv() !== "production") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/fr/admin", "/ar/admin", "/en/admin", "/auth/",
          "/fr/reserve/success", "/ar/reserve/success", "/en/reserve/success",
          "/fr/review/", "/ar/review/", "/en/review/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
