/**
 * Static brand fallback used by the public shell.
 * From Phase 3, public pages read these values from `company_settings`
 * (editable by the owner) and only fall back to this file.
 */
export const site = {
  name: "Atlas Drive",
  phone: "+212522123456",
  whatsapp: "+212661123456",
  email: "contact@atlasdrive.test",
  address: {
    fr: "123 Boulevard Zerktouni, Maârif, Casablanca",
    ar: "123 شارع الزرقطوني، المعاريف، الدار البيضاء",
    en: "123 Zerktouni Boulevard, Maarif, Casablanca",
  },
  social: {
    instagram: "https://instagram.com/atlasdrive.demo",
    facebook: "https://facebook.com/atlasdrive.demo",
    tiktok: "https://tiktok.com/@atlasdrive.demo",
  },
} as const;
