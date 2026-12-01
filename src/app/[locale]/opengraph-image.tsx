import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { site } from "@/config/site";

export const alt = `${site.name} — El Hajeb`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const taglines: Record<string, string> = {
  fr: "Location de voitures à El Hajeb",
  en: "Car rental in El Hajeb",
  // Arabic shaping needs an embedded font; keep the shared card Latin-only.
  ar: "Car rental · Location · El Hajeb",
};

/** Default social-sharing card for every page (vehicle pages use their photo). */
export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const png = await readFile(join(process.cwd(), "public", "brand", "hidaya-logo-gold.png"));
  const logo = `data:image/png;base64,${png.toString("base64")}`;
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
          background: "radial-gradient(circle at 85% 15%, rgba(198,161,91,0.25), transparent 55%), #101010",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={420} height={141} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>{taglines[locale] ?? taglines.fr}</div>
          <div style={{ fontSize: 30, color: "#C6A15B" }}>El Hajeb · Maroc · WhatsApp</div>
        </div>
      </div>
    ),
    size,
  );
}
