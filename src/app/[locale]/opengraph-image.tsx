import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const alt = `${site.name} — Casablanca`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const taglines: Record<string, string> = {
  fr: "Location de voitures à Casablanca",
  en: "Car rental in Casablanca",
  // Arabic shaping needs an embedded font; keep the shared card Latin-only.
  ar: "Car rental · Location · Casablanca",
};

/** Default social-sharing card for every page (vehicle pages use their photo). */
export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #141a3b 0%, #24339b 60%, #e0782f 140%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "white",
              color: "#24339b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 32,
              fontWeight: 800,
            }}
          >
            AD
          </div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>{site.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>{taglines[locale] ?? taglines.fr}</div>
          <div style={{ fontSize: 30, color: "#fae7d2" }}>Mohammed V (CMN) · Casa-Voyageurs · WhatsApp 7/7</div>
        </div>
      </div>
    ),
    size,
  );
}
