import type { MetadataRoute } from "next";

/**
 * Installable staff app ("Ajouter à l'écran d'accueil"): opens straight on the
 * management space, full screen, with the agency icon.
 * Web Push: not enabled yet — see README ("Notifications push").
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/admin",
    name: "Hidaya Prestige Car — Gestion",
    short_name: "Hidaya Gestion",
    description: "Espace de gestion de l'agence : réservations, véhicules, clients, contrats.",
    start_url: "/fr/admin",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#101010",
    theme_color: "#101010",
    lang: "fr",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
