import { describe, expect, it } from "vitest";
import { hoursFromInput, settingsSchema, socialUrl } from "./schemas";

const valid = {
  company_name: "Hidaya Prestige Car",
  phone: "0619982524",
  whatsapp_number: "+212 660 106 486",
  email: "Contact@Example.ma",
  city: "El Hajeb",
  address_fr: "166 avenue Hassan II",
  min_rental_days: "1",
  max_rental_days: "90",
  min_notice_hours: "3",
  buffer_minutes: "120",
  max_pending_per_customer: "3",
  default_deposit_mad: "5000",
};

describe("settingsSchema", () => {
  it("normalises phones and e-mail", () => {
    const r = settingsSchema.parse(valid);
    expect(r.phone).toBe("+212619982524");
    expect(r.whatsapp_number).toBe("+212660106486");
    expect(r.email).toBe("contact@example.ma");
  });

  it("refuses a maximum below the minimum", () => {
    const r = settingsSchema.safeParse({ ...valid, min_rental_days: "5", max_rental_days: "3" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["max_rental_days"]);
  });
});

describe("socialUrl", () => {
  it("accepts https links on the network's domain only", () => {
    expect(socialUrl("instagram").safeParse("https://www.instagram.com/hidaya").success).toBe(true);
    expect(socialUrl("instagram").safeParse("").success).toBe(true);
    expect(socialUrl("instagram").safeParse("http://instagram.com/x").success).toBe(false);
    expect(socialUrl("instagram").safeParse("https://instagram.com.evil.example/x").success).toBe(false);
    expect(socialUrl("facebook").safeParse("javascript:alert(1)").success).toBe(false);
    expect(socialUrl("tiktok").safeParse("https://user:pw@tiktok.com/@x").success).toBe(false);
  });
});

describe("hoursFromInput", () => {
  it("keeps lines with a French text, in order", () => {
    expect(hoursFromInput({ hours1_fr: "Lun–Sam 8h30–19h", hours1_ar: "الإثنين", hours3_fr: "Dimanche fermé" })).toEqual({
      lines: [{ fr: "Lun–Sam 8h30–19h", ar: "الإثنين" }, { fr: "Dimanche fermé" }],
    });
  });
});
