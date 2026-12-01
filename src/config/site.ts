/**
 * Brand constants and static fallback for company details.
 * Public pages read the live values from `company_settings` (editable by the
 * owner) and only fall back to this file when the database is unavailable.
 */
export const site = {
  name: "Hidaya Prestige Car",
  phone: "+212619982524",
  whatsapp: "+212660106486",
  email: "najiboulahrir4@gmail.com",
  city: "El Hajeb",
  address: {
    fr: "2ème étage, 166 avenue Hassan II, El Hajeb",
    ar: "الطابق الثاني، 166 شارع الحسن الثاني، الحاجب",
    en: "2nd floor, 166 Hassan II Avenue, El Hajeb",
  },
  social: {} as Partial<Record<"instagram" | "facebook" | "tiktok", string>>,
  logo: {
    gold: { src: "/brand/hidaya-logo-gold.png", width: 1223, height: 411 },
    white: { src: "/brand/hidaya-logo-white.png", width: 1223, height: 411 },
    ink: { src: "/brand/hidaya-logo-ink.png", width: 1223, height: 411 },
  },
} as const;
