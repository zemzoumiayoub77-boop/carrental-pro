import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/fr/admin", "/ar/admin", "/en/admin", "/auth/", "/fr/reserve/success", "/ar/reserve/success", "/en/reserve/success"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
