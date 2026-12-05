#!/usr/bin/env node
/**
 * Demo data for presentations (hosted DEVELOPMENT / DEMO project only).
 *
 *   node scripts/demo/seed-demo.mjs            → show what will happen (dry run)
 *   node scripts/demo/seed-demo.mjs --apply    → wipe bookings data, then load the demo
 *   node scripts/demo/seed-demo.mjs --wipe     → only wipe (before going live)
 *
 * Wipes: contracts, payments, reviews, reservations, customers (+ documents),
 * expenses, notification log, maintenance blocks. Keeps: staff, settings,
 * locations, extras, categories, vehicles (archives the extra demo vehicles).
 * Run `npm run db:backup` first. Refuses to run without SUPABASE_SECRET_KEY.
 *
 * All people below are invented; ID numbers start with "DEMO" so they can never
 * match a real CIN; phone numbers use the +212 600 000 0xx range.
 */
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(join(ROOT, "package.json"));
const sharp = require("sharp");

const APPLY = process.argv.includes("--apply");
const WIPE_ONLY = process.argv.includes("--wipe");

function loadEnv() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
      const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch {}
  return env;
}
const env = loadEnv();
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY");
  process.exit(1);
}
/** Retries network failures (flaky connections) — every step is safe to repeat. */
async function fetchRetry(input, init) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (e) {
      if (attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
  global: { fetch: fetchRetry },
});
console.log(`Target: ${new URL(env.NEXT_PUBLIC_SUPABASE_URL).host}`);
if (!APPLY && !WIPE_ONLY) console.log("DRY RUN — add --apply (load demo) or --wipe (only clear).\n");

const ok = (res, what) => {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
};

// ---------------------------------------------------------------------------
// Dates (Casablanca local time, UTC+1)
// ---------------------------------------------------------------------------
const DAY = 86_400_000;
const todayLocal = new Date(Date.now() + 3_600_000);
const ymd = (d) => d.toISOString().slice(0, 10);
const dayOffset = (n) => ymd(new Date(Date.UTC(todayLocal.getUTCFullYear(), todayLocal.getUTCMonth(), todayLocal.getUTCDate()) + n * DAY));
/** Local "YYYY-MM-DD" at HH:00 Casablanca → ISO. */
const at = (n, hour = 10) => new Date(`${dayOffset(n)}T${String(hour).padStart(2, "0")}:00:00+01:00`).toISOString();

// ---------------------------------------------------------------------------
// Wipe
// ---------------------------------------------------------------------------
async function wipe() {
  const counts = {};
  for (const t of ["contracts", "payments", "reviews", "review_invitations", "reservations", "customers", "expenses", "notification_log"]) {
    const { count } = await db.from(t).select("*", { count: "exact", head: true });
    counts[t] = count;
  }
  console.log("Will delete:", counts, "+ maintenance blocks + customer/contract files");
  if (!APPLY && !WIPE_ONLY) return;

  const files = async (bucket, prefix) => {
    const { data } = await db.storage.from(bucket).list(prefix, { limit: 1000 });
    return (data ?? []).filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
  };
  // Contract files (signatures, departure photos) — keep the agency stamp.
  const { data: contractDirs } = await db.storage.from("contract-files").list("contracts", { limit: 1000 });
  for (const d of contractDirs ?? []) {
    const paths = await files("contract-files", `contracts/${d.name}`);
    if (paths.length) ok(await db.storage.from("contract-files").remove(paths), "remove contract files");
  }
  const { data: docDirs } = await db.storage.from("customer-documents").list("customers", { limit: 1000 });
  for (const d of docDirs ?? []) {
    const paths = await files("customer-documents", `customers/${d.name}`);
    if (paths.length) ok(await db.storage.from("customer-documents").remove(paths), "remove documents");
  }

  const all = (q) => q.not("id", "is", null);
  ok(await all(db.from("contracts").delete()), "contracts");
  ok(await all(db.from("payments").delete()), "payments");
  ok(await all(db.from("reviews").delete()), "reviews");
  ok(await all(db.from("review_invitations").delete()), "review_invitations");
  ok(await db.from("notification_log").delete().gt("id", 0), "notification_log");
  ok(await all(db.from("reservations").delete()), "reservations");
  ok(await all(db.from("availability_blocks").delete()), "blocks");
  ok(await all(db.from("customers").delete()), "customers");
  ok(await all(db.from("expenses").delete()), "expenses");
  ok(await db.from("contract_counters").delete().gt("year", 0), "contract counters");
  console.log("Wiped.");
}

// ---------------------------------------------------------------------------
// Vehicles: keep 10, archive the others, photos, papers
// ---------------------------------------------------------------------------
const KEEP = [
  // key = photo prefix in assets/demo/cars
  { key: "dacia-logan", brand: "Dacia", model: "Logan", year: 2024, color: "Bleu", km: 18400, plate: "48213-A-33", inclKm: 250, long: [7, 240], featured: true,
    desc: { fr: "La berline familiale la plus louée du Maroc : grand coffre, sobre et confortable pour les longs trajets.", ar: "السيارة العائلية الأكثر كراءً في المغرب: صندوق واسع، اقتصادية ومريحة في الرحلات الطويلة.", en: "Morocco's favourite family saloon: big boot, frugal and comfortable on long trips." } },
  { key: "dacia-sandero", brand: "Dacia", model: "Sandero", year: 2024, color: "Noir", km: 9200, plate: "51077-A-33", inclKm: 250, long: [7, 220], featured: false,
    desc: { fr: "Citadine moderne et économique, idéale en ville comme sur route.", ar: "سيارة حضرية حديثة واقتصادية، مثالية في المدينة وعلى الطريق.", en: "Modern, economical city car, great in town and on the road." } },
  { key: "dacia-duster", brand: "Dacia", model: "Duster", year: 2024, color: "Gris", km: 31250, plate: "39928-A-33", inclKm: null, long: [7, 350], featured: true,
    desc: { fr: "SUV robuste et spacieux, parfait pour l'Atlas, Ifrane et les routes de montagne.", ar: "سيارة رباعية متينة وواسعة، مثالية للأطلس وإفران وطرق الجبال.", en: "Rugged, roomy SUV — perfect for the Atlas, Ifrane and mountain roads." } },
  { key: "renault-clio", brand: "Renault", model: "Clio 5", year: 2024, color: "Noir", km: 14600, plate: "52301-A-33", inclKm: 250, long: null, featured: true,
    desc: { fr: "Compacte, agréable à conduire et bien équipée (écran, caméra de recul).", ar: "سيارة صغيرة ممتعة في القيادة ومجهزة جيدًا (شاشة، كاميرا خلفية).", en: "Compact, fun to drive and well equipped (screen, rear camera)." } },
  { key: "peugeot-208", brand: "Peugeot", model: "208", year: 2024, color: "Bleu", km: 12100, plate: "50612-A-33", inclKm: 250, long: null, featured: false,
    desc: { fr: "Design moderne et i-Cockpit : une citadine élégante et confortable.", ar: "تصميم عصري ولوحة قيادة رقمية: سيارة حضرية أنيقة ومريحة.", en: "Modern design and i-Cockpit: a stylish, comfortable city car." } },
  { key: "hyundai-accent", brand: "Hyundai", model: "Accent", year: 2024, color: "Blanc", km: 22800, plate: "47355-A-33", inclKm: 250, long: null, featured: false,
    desc: { fr: "Berline fiable et confortable, boîte automatique, idéale pour les trajets en famille.", ar: "سيدان موثوقة ومريحة بعلبة سرعات أوتوماتيكية، مثالية للعائلة.", en: "Reliable, comfortable automatic saloon, ideal for family trips." } },
  { key: "kia-picanto", brand: "Kia", model: "Picanto", year: 2024, color: "Jaune", km: 8300, plate: "53140-A-33", inclKm: 200, long: [7, 200], featured: false,
    desc: { fr: "Petite, maniable et très économique : la reine du stationnement en ville.", ar: "صغيرة وسهلة القيادة واقتصادية جدًا: الأفضل للركن في المدينة.", en: "Small, nimble and very economical — easy parking in town." } },
  { key: "toyota-yaris", brand: "Toyota", model: "Yaris Hybrid", year: 2024, color: "Blanc", km: 16900, plate: "49870-A-33", inclKm: 250, long: null, featured: false,
    desc: { fr: "Hybride automatique : silencieuse et très sobre en consommation.", ar: "هجينة أوتوماتيكية: هادئة واستهلاكها منخفض جدًا.", en: "Automatic hybrid: quiet and very low fuel use." } },
  { key: "volkswagen-t-roc", brand: "Volkswagen", model: "T-Roc", year: 2023, color: "Gris", km: 27400, plate: "44218-A-33", inclKm: null, long: null, featured: true,
    desc: { fr: "SUV compact premium, confortable et sûr, boîte automatique DSG.", ar: "سيارة رباعية مدمجة فاخرة، مريحة وآمنة، بعلبة سرعات أوتوماتيكية.", en: "Premium compact SUV, comfortable and safe, DSG automatic." } },
  { key: "mercedes-classe-c", brand: "Mercedes-Benz", model: "Classe C", year: 2024, color: "Gris argent", km: 11800, plate: "50999-A-33", inclKm: null, long: null, featured: true,
    desc: { fr: "Le prestige : finitions haut de gamme, conduite souple, idéale pour les mariages et rendez-vous d'affaires.", ar: "الفخامة: تشطيبات راقية وقيادة سلسة، مثالية للأعراس واللقاءات المهنية.", en: "Prestige: premium finish and smooth ride, ideal for weddings and business." } },
];

async function vehicles() {
  const rows = ok(await db.from("vehicles").select("id, slug, brand, model, year, base_daily_rate_mad, deleted_at, sort_order").order("sort_order"), "vehicles");
  const used = new Set();
  const kept = [];
  for (const [i, k] of KEEP.entries()) {
    // Prefer the car already in use (re-runs keep the same vehicle, its plate and photos).
    const same = (r) => !used.has(r.id) && r.brand === k.brand && r.model === k.model && r.year === k.year;
    const v = rows.find((r) => same(r) && !r.deleted_at) ?? rows.find(same);
    if (!v) throw new Error(`Vehicle not found: ${k.brand} ${k.model} ${k.year}`);
    used.add(v.id);
    kept.push({ ...k, id: v.id, slug: v.slug, rate: Number(v.base_daily_rate_mad), sort: i + 1 });
  }
  const archive = rows.filter((r) => !used.has(r.id) && !r.deleted_at);
  console.log(`Vehicles: keep ${kept.length}, archive ${archive.length}`);
  if (!APPLY) return kept;

  for (const r of archive) ok(await db.from("vehicles").update({ deleted_at: new Date().toISOString() }).eq("id", r.id), "archive");

  // Clean web addresses: a kept car gets "dacia-duster-2024", not "dacia-duster-2024-1".
  for (const k of kept) {
    // Only a short duplicate counter after the year ("-2024-1"), never the year itself.
    const base = k.slug.replace(/(-\d{4})-\d{1,2}$/, "$1");
    if (base === k.slug) continue;
    const holder = rows.find((r) => r.slug === base && r.id !== k.id);
    if (holder && !used.has(holder.id)) {
      ok(await db.from("vehicles").update({ slug: `${base}-archive-${holder.id.slice(0, 4)}` }).eq("id", holder.id), "rename archived slug");
    }
    if (!holder || !used.has(holder.id)) {
      ok(await db.from("vehicles").update({ slug: base }).eq("id", k.id), "clean slug");
      k.slug = base;
    }
  }

  // Papers: everything valid for months, except 4 alerts for the dashboard.
  const far = (n) => dayOffset(n);
  for (const k of kept) {
    const papers = {
      insurance_expires_on: far(160 + k.sort * 9),
      inspection_due_on: far(200 + k.sort * 7),
      vignette_expires_on: far(390),
      registration_expires_on: null,
      oil_change_due_on: far(70 + k.sort * 5),
      oil_change_due_km: Math.ceil((k.km + 8000) / 1000) * 1000,
    };
    if (k.key === "dacia-logan") papers.insurance_expires_on = far(5); //     orange (< 7 days)
    if (k.key === "dacia-duster") { papers.oil_change_due_on = far(-3); papers.oil_change_due_km = 31000; } // red (overdue)
    if (k.key === "renault-clio") papers.inspection_due_on = far(18); //      soon (< 30 days)
    if (k.key === "mercedes-classe-c") papers.vignette_expires_on = far(-2); // red (expired)
    ok(
      await db
        .from("vehicles")
        .update({
          deleted_at: null,
          is_published: true,
          is_featured: k.featured,
          status: k.key === "hyundai-accent" ? "maintenance" : "active",
          sort_order: k.sort,
          color: k.color,
          mileage_km: k.km,
          plate_number: k.plate,
          description: k.desc,
          included_km_per_day: k.inclKm,
          long_rental_min_days: k.long?.[0] ?? null,
          long_rental_daily_rate_mad: k.long?.[1] ?? null,
          ...papers,
        })
        .eq("id", k.id),
      `update ${k.key}`,
    );

    // Photos (replace)
    const old = ok(await db.from("vehicle_images").select("id, storage_path").eq("vehicle_id", k.id), "images");
    if (old.length) {
      ok(await db.from("vehicle_images").delete().eq("vehicle_id", k.id), "delete images");
      await db.storage.from("vehicle-images").remove(old.map((o) => o.storage_path));
    }
    const dir = join(ROOT, "assets", "demo", "cars");
    const files = readdirSync(dir).filter((f) => f.startsWith(`${k.key}-`) && f.endsWith(".webp")).sort();
    for (const [n, f] of files.entries()) {
      const path = `vehicles/${k.id}/${randomUUID()}.webp`;
      ok(await db.storage.from("vehicle-images").upload(path, readFileSync(join(dir, f)), { contentType: "image/webp", upsert: true }), `upload ${f}`);
      ok(await db.from("vehicle_images").insert({ vehicle_id: k.id, storage_path: path, sort_order: n, is_cover: n === 0 }), `image row ${f}`);
    }
  }
  console.log("Vehicles updated with photos.");
  return kept;
}

// ---------------------------------------------------------------------------
// Customers, reservations, payments, contract
// ---------------------------------------------------------------------------
const CUSTOMERS = [
  { full_name: "Yassine El Idrissi", phone: "+212600000011", city: "Meknès", address: "12 rue Abdelkrim El Khattabi, Meknès", dob: "1988-04-12", doc: "DEMO1011", lic: "DEMO-P-2011", licOn: "2009-06-20", locale: "fr" },
  { full_name: "Salma Benjelloun", phone: "+212600000012", city: "Fès", address: "45 avenue Hassan II, Fès", dob: "1993-09-03", doc: "DEMO1012", lic: "DEMO-P-2012", licOn: "2014-02-11", locale: "fr" },
  { full_name: "Hamza Ouazzani", phone: "+212600000013", city: "El Hajeb", address: "Hay Salam, El Hajeb", dob: "1990-01-25", doc: "DEMO1013", lic: "DEMO-P-2013", licOn: "2011-07-08", locale: "ar" },
  { full_name: "Nadia Chraibi", phone: "+212600000014", city: "Rabat", address: "8 rue Oued Ziz, Agdal, Rabat", dob: "1985-11-30", doc: "DEMO1014", lic: "DEMO-P-2014", licOn: "2006-03-15", locale: "fr" },
  { full_name: "Omar Alaoui", phone: "+212600000015", city: "Ifrane", address: "Résidence Atlas, Ifrane", dob: "1979-05-17", doc: "DEMO1015", lic: "DEMO-P-2015", licOn: "1999-10-02", locale: "ar" },
  { full_name: "Imane Tahiri", phone: "+212600000016", city: "Casablanca", address: "120 boulevard Zerktouni, Casablanca", dob: "1996-08-09", doc: "DEMO1016", lic: "DEMO-P-2016", licOn: "2017-05-22", locale: "fr" },
  { full_name: "Rachid Bennis", phone: "+212600000017", city: "Meknès", address: "Hamria, Meknès", dob: "1983-02-14", doc: "DEMO1017", lic: "DEMO-P-2017", licOn: "2004-09-09", locale: "fr",
    blacklist: "Véhicule rendu avec 2 jours de retard et sans prévenir (exemple de démo)." },
];

async function bookings(kept, staff) {
  if (!APPLY) {
    console.log(`Will create ${CUSTOMERS.length} customers, ~14 reservations, payments, 1 signed contract, 3 expenses.`);
    return;
  }
  const managerId = staff.manager;
  const locs = ok(await db.from("locations").select("id, type, pickup_fee_mad, return_fee_mad").eq("is_active", true).order("sort_order"), "locations");
  const agency = locs.find((l) => l.type === "agency") ?? locs[0];
  const airport = locs.find((l) => l.type === "airport") ?? agency;
  const station = locs.find((l) => l.type === "train_station") ?? agency;

  const customers = [];
  for (const c of CUSTOMERS) {
    const row = ok(
      await db
        .from("customers")
        .insert({
          full_name: c.full_name,
          phone: c.phone,
          whatsapp: c.phone,
          email: null,
          date_of_birth: c.dob,
          nationality: "MA",
          id_document_type: "national_id",
          id_document_number: c.doc,
          driver_license_number: c.lic,
          license_issued_on: c.licOn,
          address: c.address,
          city: c.city,
          preferred_locale: c.locale,
          is_blacklisted: !!c.blacklist,
          blacklist_reason: c.blacklist ?? null,
          notes: c.blacklist ? null : "Client de démonstration (données fictives).",
          consent_at: new Date().toISOString(),
        })
        .select("id")
        .single(),
      `customer ${c.full_name}`,
    );
    customers.push({ ...c, id: row.id });
  }
  const car = Object.fromEntries(kept.map((k) => [k.key, k]));
  const cu = (i) => customers[i];

  // [customer, car, startDay, endDay, status, source, pickup, extrasPerDay]
  const plan = [
    // past, completed
    [0, "dacia-logan", -40, -33, "completed", "whatsapp", agency],
    [1, "renault-clio", -30, -26, "completed", "website", station],
    [3, "mercedes-classe-c", -21, -18, "completed", "phone", airport],
    [4, "dacia-duster", -16, -9, "completed", "walk_in", agency],
    [6, "peugeot-208", -12, -10, "completed", "whatsapp", agency],
    [2, "kia-picanto", -8, -5, "completed", "website", agency],
    // ongoing (picked up)
    [5, "dacia-duster", -2, 4, "active", "whatsapp", airport],
    [1, "mercedes-classe-c", -1, 2, "active", "phone", agency],
    [0, "renault-clio", 0, 3, "active", "website", agency],
    // upcoming, confirmed
    [3, "volkswagen-t-roc", 6, 13, "confirmed", "whatsapp", airport],
    [4, "toyota-yaris", 9, 12, "confirmed", "website", station],
    // new requests to accept during the demo
    [2, "dacia-sandero", 3, 6, "pending", "website", agency],
    [5, "peugeot-208", 7, 10, "pending", "website", agency],
    // cancelled
    [6, "dacia-logan", 2, 4, "cancelled", "website", agency],
  ];

  const reservations = [];
  for (const [ci, key, s, e, status, source, loc] of plan) {
    const v = car[key];
    const days = e - s;
    const rate = v.long && days >= v.long[0] ? v.long[1] : v.rate;
    const subtotal = rate * days;
    const discount = !v.long && days >= 7 ? Math.round(subtotal * 0.1) : 0;
    const fees = Number(loc.pickup_fee_mad) + Number(agency.return_fee_mad);
    const startAt = at(s, 10);
    const endAt = at(e, 10);
    const decided = status !== "pending";
    const row = ok(
      await db
        .from("reservations")
        .insert({
          customer_id: cu(ci).id,
          vehicle_id: v.id,
          pickup_location_id: loc.id,
          return_location_id: agency.id,
          start_at: startAt,
          end_at: endAt,
          status,
          source,
          rental_days: days,
          daily_rate_mad: rate,
          subtotal_mad: subtotal,
          discount_mad: discount,
          fees_mad: fees,
          total_mad: subtotal - discount + fees,
          deposit_mad: v.key === "mercedes-classe-c" ? 15000 : v.key === "volkswagen-t-roc" ? 8000 : v.key === "dacia-duster" ? 6000 : 5000,
          locale: cu(ci).locale,
          customer_message: status === "pending" ? "Bonjour, je souhaite récupérer la voiture vers 10h. Merci." : null,
          created_by: source === "website" ? null : managerId,
          decided_by: decided ? managerId : null,
          decided_at: decided ? new Date(Date.parse(startAt) - 3 * DAY).toISOString() : null,
          picked_up_at: status === "active" || status === "completed" ? startAt : null,
          returned_at: status === "completed" ? endAt : null,
          created_at: new Date(Math.min(Date.now(), Date.parse(startAt) - 5 * DAY)).toISOString(),
        })
        .select("id, reference, total_mad, deposit_mad, status, start_at, end_at, vehicle_id")
        .single(),
      `reservation ${key}`,
    );
    reservations.push({ ...row, key, ci });
    if (["confirmed", "active", "completed"].includes(status)) {
      const buffer = 120 * 60_000;
      ok(
        await db.from("availability_blocks").insert({
          vehicle_id: v.id,
          kind: "reservation",
          reservation_id: row.id,
          period: `[${startAt},${new Date(Date.parse(endAt) + buffer).toISOString()})`,
          created_by: managerId,
        }),
        `block ${key}`,
      );
    }
  }

  // Maintenance block for the Accent (shown "En entretien")
  const accent = car["hyundai-accent"];
  ok(
    await db.from("availability_blocks").insert({
      vehicle_id: accent.id,
      kind: "maintenance",
      period: `[${at(-1, 9)},${at(2, 18)})`,
      note: "Vidange + plaquettes de frein (démo)",
      created_by: managerId,
    }),
    "maintenance block",
  );

  // Payments
  const pay = async (r, kind, method, amount, dayN, note) =>
    ok(
      await db.from("payments").insert({
        reservation_id: r.id,
        kind,
        method,
        amount_mad: amount,
        received_at: at(dayN, 11),
        recorded_by: managerId,
        note: note ?? null,
      }),
      `payment ${r.reference}`,
    );
  const methods = ["cash", "card", "transfer", "cheque"];
  for (const [i, r] of reservations.entries()) {
    const startDay = Math.round((Date.parse(r.start_at) - Date.parse(at(0, 10))) / DAY);
    const endDay = Math.round((Date.parse(r.end_at) - Date.parse(at(0, 10))) / DAY);
    const total = Number(r.total_mad);
    const advance = Math.round(total * 0.3);
    if (r.status === "completed") {
      await pay(r, "rental", methods[i % 4], advance, startDay - 2, "Avance");
      await pay(r, "rental", "cash", total - advance, startDay, "Reste à payer");
      await pay(r, "deposit", i % 2 ? "card" : "cash", Number(r.deposit_mad), startDay, "Caution");
      await pay(r, "deposit_refund", i % 2 ? "card" : "cash", Number(r.deposit_mad), endDay, "Caution restituée");
    } else if (r.status === "active") {
      await pay(r, "rental", methods[(i + 1) % 4], advance, startDay - 1, "Avance");
      await pay(r, "deposit", "cash", Number(r.deposit_mad), startDay, "Caution");
    } else if (r.status === "confirmed") {
      await pay(r, "rental", i % 2 ? "transfer" : "cash", advance, -1, "Avance à la réservation");
    }
  }

  // Expenses
  for (const x of [
    { spent_on: dayOffset(-20), category: "maintenance", amount_mad: 650, method: "cash", vehicle_id: car["dacia-duster"].id, supplier: "Garage Atlas", description: "Vidange + filtres (démo)" },
    { spent_on: dayOffset(-12), category: "cleaning", amount_mad: 240, method: "cash", vehicle_id: null, supplier: "Lavage Saïss", description: "Lavage de 6 véhicules (démo)" },
    { spent_on: dayOffset(-6), category: "insurance", amount_mad: 4200, method: "transfer", vehicle_id: car["mercedes-classe-c"].id, supplier: "Assurance (démo)", description: "Assurance annuelle (démo)" },
  ]) ok(await db.from("expenses").insert({ ...x, recorded_by: managerId }), "expense");

  // Signed sample contract on the ongoing Duster rental
  const r = reservations.find((x) => x.key === "dacia-duster" && x.status === "active");
  const year = new Date(at(0)).getUTCFullYear();
  ok(await db.from("contract_counters").upsert({ year, last: 1 }), "counter");
  const contractId = randomUUID();
  const sigPath = `contracts/${contractId}/signature-${randomUUID()}.png`;
  ok(await db.storage.from("contract-files").upload(sigPath, await signaturePng(), { contentType: "image/png", upsert: true }), "signature");
  const photoPaths = [];
  const dir = join(ROOT, "assets", "demo", "cars");
  for (const f of readdirSync(dir).filter((f) => f.startsWith("dacia-duster-")).sort()) {
    const p = `contracts/${contractId}/photo-${randomUUID()}.webp`;
    ok(await db.storage.from("contract-files").upload(p, readFileSync(join(dir, f)), { contentType: "image/webp", upsert: true }), "photo");
    photoPaths.push(p);
  }
  const prefix = ok(await db.from("company_settings").select("contract_prefix").single(), "prefix").contract_prefix;
  ok(
    await db.from("contracts").insert({
      id: contractId,
      reservation_id: r.id,
      number: `${prefix}-${year}-0001`,
      second_driver: { full_name: "Karim Tahiri", id_number: "DEMO1099", license_number: "DEMO-P-2099", license_issued_on: "2012-04-18", phone: "+212600000018", address: "Casablanca" },
      mileage_out: car["dacia-duster"].km - 820,
      fuel_out: 8,
      damages: [{ zone: "front_bumper", note: "Rayure légère" }, { zone: "rear_right_door", note: "Petite bosse" }],
      notes: "Véhicule propre, roue de secours et cric présents.",
      photos: photoPaths,
      signature_path: sigPath,
      signer_name: cu(5).full_name,
      signed_at: at(-2, 10),
      created_by: managerId,
    }),
    "contract",
  );
  console.log(`Created ${customers.length} customers, ${reservations.length} reservations, payments, expenses and contract ${prefix}-${year}-0001.`);
}

/** A handwritten-looking signature (demo). */
async function signaturePng() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200"><path d="M30 140 C 60 40, 90 40, 100 120 S 140 170, 160 90 S 200 30, 215 120 C 225 170, 250 60, 280 110 S 330 150, 360 95 C 380 60, 400 140, 430 100 S 500 80, 560 120" fill="none" stroke="#14213d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M120 160 L 520 150" stroke="#14213d" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Round demo stamp (clearly marked DÉMO — the agency uploads its real stamp in Settings). */
async function stampPng(name, city) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <circle cx="200" cy="200" r="185" fill="none" stroke="#1d4ed8" stroke-width="10"/>
    <circle cx="200" cy="200" r="150" fill="none" stroke="#1d4ed8" stroke-width="4"/>
    <path id="top" d="M 60 200 A 140 140 0 0 1 340 200" fill="none"/>
    <path id="bottom" d="M 70 215 A 130 130 0 0 0 330 215" fill="none"/>
    <text font-family="Arial" font-weight="700" font-size="34" fill="#1d4ed8"><textPath href="#top" startOffset="50%" text-anchor="middle">${name.toUpperCase()}</textPath></text>
    <text font-family="Arial" font-weight="700" font-size="28" fill="#1d4ed8"><textPath href="#bottom" startOffset="50%" text-anchor="middle">${city.toUpperCase()} · MAROC</textPath></text>
    <text x="200" y="215" font-family="Arial" font-weight="900" font-size="64" fill="#1d4ed8" text-anchor="middle" opacity="0.9">DÉMO</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ---------------------------------------------------------------------------
// Agency settings: legal placeholders, logo, demo stamp, contract terms
// ---------------------------------------------------------------------------
const TERMS_FR = `1. Le locataire doit être âgé d'au moins 21 ans et titulaire d'un permis de conduire valide depuis au moins 2 ans. Il présente sa CIN ou son passeport et son permis originaux.
2. Le véhicule est remis propre, en bon état et avec le niveau de carburant indiqué au contrat. Il doit être restitué dans le même état et avec le même niveau de carburant ; à défaut, le carburant manquant est facturé.
3. Le véhicule ne peut être conduit que par le locataire et le(s) conducteur(s) mentionné(s) au contrat. Toute sous-location est interdite.
4. Il est interdit d'utiliser le véhicule pour le transport rémunéré de personnes ou de marchandises, des compétitions, ou hors du territoire marocain sans accord écrit de l'agence.
5. Une caution est versée au départ. Elle est restituée au retour du véhicule, après vérification de son état, déduction faite des éventuels dommages, amendes, franchise ou frais.
6. En cas d'accident, de vol ou de panne, le locataire prévient immédiatement l'agence et les autorités (constat amiable ou procès-verbal). Il ne doit faire effectuer aucune réparation sans accord de l'agence.
7. Les amendes et contraventions commises pendant la location sont à la charge du locataire.
8. Tout retard de restitution supérieur à une heure peut être facturé comme une journée supplémentaire. Une prolongation doit être demandée à l'agence avant la date de retour prévue.
9. L'assurance couvre la responsabilité civile ; les dommages au véhicule restent à la charge du locataire dans la limite de la franchise, sauf option de couverture complète.
10. Le locataire reconnaît avoir pris connaissance de l'état du véhicule décrit au contrat (schéma et photos) et accepte les présentes conditions.`;
const TERMS_AR = `1. يجب أن يكون المكتري بالغًا من العمر 21 سنة على الأقل وحاصلًا على رخصة سياقة صالحة منذ سنتين على الأقل، ويقدم أصل بطاقة التعريف الوطنية أو جواز السفر ورخصة السياقة.
2. تُسلَّم السيارة نظيفة وفي حالة جيدة وبمستوى الوقود المذكور في العقد، ويجب إرجاعها بنفس الحالة ونفس مستوى الوقود، وإلا تُحتسب قيمة الوقود الناقص.
3. لا يجوز سياقة السيارة إلا من طرف المكتري والسائق أو السائقين المذكورين في العقد. يُمنع الكراء من الباطن.
4. يُمنع استعمال السيارة في نقل الأشخاص أو البضائع بمقابل أو في السباقات أو خارج التراب المغربي دون موافقة كتابية من الوكالة.
5. يُدفع مبلغ الضمان عند الاستلام، ويُرجع عند إرجاع السيارة بعد التحقق من حالتها، مع خصم الأضرار أو المخالفات أو مبلغ التحمل أو المصاريف عند الاقتضاء.
6. في حالة حادث أو سرقة أو عطب، يُخبر المكتري الوكالة والسلطات فورًا (محضر ودي أو محضر رسمي)، ولا يقوم بأي إصلاح دون موافقة الوكالة.
7. المخالفات المرتكبة خلال مدة الكراء على عاتق المكتري.
8. كل تأخير في الإرجاع يتجاوز ساعة واحدة قد يُحتسب يومًا إضافيًا. ويجب طلب التمديد من الوكالة قبل تاريخ الإرجاع.
9. يغطي التأمين المسؤولية المدنية؛ وتبقى الأضرار اللاحقة بالسيارة على عاتق المكتري في حدود مبلغ التحمل، إلا في حالة اختيار التغطية الشاملة.
10. يُقر المكتري بأنه اطلع على حالة السيارة المبينة في العقد (الرسم والصور) ويوافق على هذه الشروط.`;

async function settings() {
  if (!APPLY) {
    console.log("Will set legal placeholders, logo, DÉMO stamp and contract terms (FR/AR).");
    return;
  }
  const s = ok(await db.from("company_settings").select("company_name, city, logo_path, stamp_path").single(), "settings");
  let logo = s.logo_path;
  if (!logo) {
    logo = `logo-${randomUUID()}.webp`;
    const buf = await sharp(readFileSync(join(ROOT, "assets", "brand", "hidaya-logo-original.webp"))).resize({ width: 600, withoutEnlargement: true }).webp({ quality: 90 }).toBuffer();
    ok(await db.storage.from("agency-assets").upload(logo, buf, { contentType: "image/webp", upsert: true }), "logo");
  }
  let stamp = s.stamp_path;
  if (!stamp) {
    stamp = `agency/stamp-${randomUUID()}.png`;
    ok(await db.storage.from("contract-files").upload(stamp, await stampPng(s.company_name, s.city), { contentType: "image/png", upsert: true }), "stamp");
  }
  ok(
    await db
      .from("company_settings")
      .update({
        legal_rc: "00000 (à compléter)",
        legal_ice: "000000000000000",
        legal_if: "00000000",
        legal_patente: "00000000",
        logo_path: logo,
        stamp_path: stamp,
        contract_terms: { fr: TERMS_FR, ar: TERMS_AR },
      })
      .eq("id", true),
    "settings",
  );
  console.log("Settings updated (legal placeholders, logo, DÉMO stamp, terms).");
}

// ---------------------------------------------------------------------------
const staffRows = ok(await db.from("staff_profiles").select("id, role, is_active"), "staff");
const staff = {
  manager: staffRows.find((s) => s.role === "manager" && s.is_active)?.id ?? staffRows.find((s) => s.role === "owner")?.id,
};
await wipe();
if (!WIPE_ONLY) {
  const kept = await vehicles();
  await settings();
  await bookings(kept, staff);
}
console.log("Done.");
