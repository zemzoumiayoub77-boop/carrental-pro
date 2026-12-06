import { describe, expect, it } from "vitest";
import { cleanMrzLines, mrzDate, nationalityName, parseMrzText } from "./mrz";

// ICAO 9303 check digit (weights 7, 3, 1).
function cd(s: string) {
  const v = (c: string) => (c === "<" ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55);
  return String([...s].reduce((sum, c, i) => sum + v(c) * [7, 3, 1][i % 3], 0) % 10);
}

/** Synthetic Moroccan CIN (TD1) with valid check digits — fictitious person. */
function moroccanCin() {
  const doc = "AB1234567";
  const l1 = `IDMAR${doc}${cd(doc)}BE123456<<<<<<<`.padEnd(30, "<").slice(0, 30);
  const dob = "900514";
  const exp = "310220";
  const l2a = `${dob}${cd(dob)}M${exp}${cd(exp)}MAR`.padEnd(29, "<");
  const composite = cd(l1.slice(5, 30) + l2a.slice(0, 7) + l2a.slice(8, 15) + l2a.slice(18, 29));
  const l2 = l2a + composite;
  const l3 = "BENNANI<<KARIM<<<<<<<<<<<<<<<<".slice(0, 30);
  return [l1, l2, l3];
}

describe("MRZ", () => {
  it("reads the ICAO passport specimen (TD3, state set to FRA)", () => {
    const r = parseMrzText(
      "P<FRAERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36FRA7408122F1204159ZE184226B<<<<<10",
    );
    expect(r).toMatchObject({
      documentType: "passport",
      idNumber: "L898902C3",
      fullName: "Anna Maria Eriksson",
      birthDate: "1974-08-12",
      expiryDate: "2012-04-15",
      sex: "F",
      nationalityCode: "FRA",
      valid: true,
    });
  });

  it("reads the ICAO ID-card specimen (TD1, state set to FRA) among OCR noise", () => {
    const r = parseMrzText(
      "REPUBLIC OF FRAPIA\nI<FRAD231458907<<<<<<<<<<<<<<<\n7408122F1204159FRA<<<<<<<<<<<6\nERIKSSON<<ANNA<MARIA<<<<<<<<<<\n",
    );
    expect(r).toMatchObject({ documentType: "national_id", idNumber: "D23145890", lastName: "Eriksson", valid: true });
  });

  it("keeps the CIN number of a Moroccan ID card", () => {
    const r = parseMrzText(moroccanCin().join("\n"));
    expect(r).toMatchObject({
      documentType: "national_id",
      idNumber: "BE123456",
      documentNumber: "AB1234567",
      fullName: "Karim Bennani",
      birthDate: "1990-05-14",
      expiryDate: "2031-02-20",
      sex: "M",
      nationalityCode: "MAR",
      valid: true,
    });
    expect(nationalityName(r!.nationalityCode)).toBe("Marocaine");
  });

  it("tolerates OCR spacing and « for <, and flags a wrong check digit", () => {
    const [l1, l2, l3] = moroccanCin();
    const noisy = ` ${l1.slice(0, 15)} ${l1.slice(15).replace(/</g, "«")}\n${l2.slice(0, 6)}9${l2.slice(7)}\n${l3}`;
    expect(cleanMrzLines(noisy)[0]).toBe(l1);
    const r = parseMrzText(noisy);
    expect(r?.valid).toBe(false);
    expect(r?.invalidFields).toContain("birthDate");
  });

  // Raw tesseract.js output on photos of fictitious specimen cards (see README).
  it("repairs fillers read as L / K / C with the wrong count (real OCR output)", () => {
    const cin = parseMrzText(
      ["IDMARAB12345 671BE123456<<<<<L<LL", "9005145M310220 AMAR<K<<L<L<L<LLLLLL6", "BENNAN T<<KARIMLLLLLLLLLLLLLLKLKL"].join("\n"),
    );
    // Check digits cover numbers and dates, not names: "I" read as "T" stays for the staff to fix on screen.
    expect(cin).toMatchObject({ idNumber: "BE123456", fullName: "Karim Bennant", birthDate: "1990-05-14", expiryDate: "2031-02-20", valid: true });
    const passport = parseMrzText(
      ["P<MARBENNANI<<KARIMLLLLLLLLLLLLLLLLLLLLLLLKLKL", "TZ12345676MAR9005145M2 908111<<<<<<<L<LL<L<L<<<08"].join("\n"),
    );
    expect(passport).toMatchObject({ documentType: "passport", idNumber: "TZ1234567", fullName: "Karim Bennani", expiryDate: "2029-08-11", valid: true });
  });

  it("returns null without an MRZ", () => {
    expect(parseMrzText("ROYAUME DU MAROC\nCARTE NATIONALE")).toBeNull();
  });

  it("dates: birth in the past century, expiry in this one", () => {
    const now = new Date("2026-12-06");
    expect(mrzDate("450101", "birth", now)).toBe("1945-01-01");
    expect(mrzDate("050101", "birth", now)).toBe("2005-01-01");
    expect(mrzDate("450101", "expiry", now)).toBe("2045-01-01");
    expect(mrzDate("991399", "birth", now)).toBeNull();
  });
});
