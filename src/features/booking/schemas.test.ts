import { describe, expect, it } from "vitest";
import { lookupSchema, requestSchema } from "./schemas";

const uuid = "3f2b8a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const valid = {
  vehicle_id: uuid,
  from: "2027-01-10",
  from_time: "10:00",
  to: "2027-01-14",
  to_time: "10:00",
  pickup_location_id: uuid,
  return_location_id: uuid,
  extras: JSON.stringify([{ extra_id: uuid, quantity: 1 }]),
  full_name: "Fatima Zahra Idrissi",
  phone: "06 61 12 34 56",
  email: "",
  date_of_birth: "1992-07-25",
  license_issued_on: "",
  flight_number: "at 205",
  consent: "on",
  website: "",
};

describe("requestSchema", () => {
  it("normalises phone and flight number, drops empty optionals", () => {
    const r = requestSchema.parse(valid);
    expect(r.phone).toBe("+212661123456");
    expect(r.flight_number).toBe("AT205");
    expect(r.email).toBeUndefined();
    expect(r.extras).toEqual([{ extra_id: uuid, quantity: 1 }]);
  });

  it.each([
    ["consent missing", { consent: undefined }],
    ["bad phone", { phone: "12" }],
    ["under 18", { date_of_birth: new Date().toISOString().slice(0, 10) }],
    ["tampered extras JSON", { extras: "{not json" }],
    ["duplicate extras", { extras: JSON.stringify([{ extra_id: uuid, quantity: 1 }, { extra_id: uuid, quantity: 2 }]) }],
    ["name without letters", { full_name: "1234" }],
    ["bad email", { email: "nope" }],
  ])("rejects %s", (_, override) => {
    expect(requestSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });
});

describe("lookupSchema", () => {
  it("accepts references with or without the prefix, any case", () => {
    expect(lookupSchema.parse({ reference: "crp-7k3qx9", phone: "0661123456" })).toEqual({
      reference: "CRP-7K3QX9",
      phone: "+212661123456",
    });
    expect(lookupSchema.parse({ reference: "7K3QX9", phone: "+212661123456" }).reference).toBe("CRP-7K3QX9");
  });

  it("rejects ambiguous characters and bad phones", () => {
    expect(lookupSchema.safeParse({ reference: "CRP-0O1IL9", phone: "0661123456" }).success).toBe(false);
    expect(lookupSchema.safeParse({ reference: "CRP-7K3QX9", phone: "1" }).success).toBe(false);
  });
});
