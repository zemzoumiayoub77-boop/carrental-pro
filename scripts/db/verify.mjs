// =============================================================================
// Database verification without Docker.
//
// Loads every migration + seed into an embedded Postgres (PGlite), with a
// minimal stand-in for Supabase's `auth` and `storage` schemas and API roles,
// then asserts the security model and booking rules.
//
//   npm run db:verify
//
// The authoritative tests for a real Supabase stack are the pgTAP files in
// supabase/tests (run with `supabase test db`). This script gives the same
// guarantees a fast feedback loop on machines without Docker.
// =============================================================================
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const root = join(import.meta.dirname, "..", "..");
const migrationsDir = join(root, "supabase", "migrations");

/** ISO timestamp N days from today (UTC midnight) at the given hour. */
const D = (days, hour) => {
  const d = new Date();
  d.setUTCHours(hour, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
};

const OWNER = "a0000000-0000-4000-8000-000000000001";
const MANAGER = "a0000000-0000-4000-8000-000000000002";
const AGENT = "a0000000-0000-4000-8000-000000000003";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  -- Worst case for anon/authenticated: older projects grant them everything
  -- by default, so our explicit REVOKEs are really exercised. service_role
  -- gets NOTHING by default, like current hosted projects: migrations must
  -- grant it explicitly.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;

  create schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    instance_id uuid, id uuid primary key, aud text, role text, email text unique,
    encrypted_password text, email_confirmed_at timestamptz,
    raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}',
    created_at timestamptz, updated_at timestamptz, confirmation_token text,
    email_change text, email_change_token_new text, recovery_token text
  );
  create table auth.identities (
    id uuid primary key, user_id uuid references auth.users on delete cascade, provider_id text,
    identity_data jsonb, provider text, last_sign_in_at timestamptz,
    created_at timestamptz, updated_at timestamptz
  );
  create table auth.mfa_factors (
    id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade,
    factor_type text default 'totp', status text not null
  );
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
  $$;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(auth.jwt() ->> 'sub', '')::uuid
  $$;
  grant execute on function auth.jwt(), auth.uid() to anon, authenticated, service_role;

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets,
    name text, owner uuid
  );
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated, service_role;
`;

let failures = 0;
let passes = 0;
function ok(cond, label) {
  if (cond) {
    passes++;
    console.log(`  ✓ ${label}`);
  } else {
    failures++;
    console.log(`  ✗ ${label}`);
  }
}

async function main() {
  const db = await PGlite.create({ extensions: { btree_gist, pgcrypto } });
  await db.exec(SUPABASE_STUB);

  const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    try {
      await db.exec(readFileSync(join(migrationsDir, f), "utf8"));
      console.log(`migration ${f} ✓`);
    } catch (e) {
      console.error(`migration ${f} FAILED: ${e.message}`);
      throw e;
    }
  }
  await db.exec(readFileSync(join(root, "supabase", "seed.sql"), "utf8"));
  console.log("seed ✓\n");

  /** Run fn as an API role with given JWT claims, always resetting afterwards. */
  async function as(role, claims, fn) {
    await db.exec(`set role ${role}`);
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify(claims ?? {})]);
    try {
      return await fn();
    } finally {
      await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`);
    }
  }
  const staff = (id, aal = "aal1") => ({ sub: id, role: "authenticated", aal });
  async function err(fn) {
    try {
      await fn();
      return null;
    } catch (e) {
      return e;
    }
  }
  const one = async (sql, params) => (await db.query(sql, params)).rows[0];

  console.log("Seed data");
  const counts = await one(`
    select (select count(*) from vehicles)::int as vehicles,
           (select count(*) from customers)::int as customers,
           (select count(*) from reservations)::int as reservations,
           (select count(*) from reservations where status = 'pending')::int as pending,
           (select count(*) from availability_blocks)::int as blocks,
           (select count(*) from staff_profiles)::int as staff,
           (select count(*) from audit_log)::int as audit`);
  console.log("   ", counts);
  ok(counts.vehicles === 30, "30 vehicles");
  ok(counts.customers === 40, "40 customers");
  ok(counts.reservations > 150, "realistic reservation history (>150)");
  ok(counts.pending > 5, "pending requests in the pipeline");
  ok(counts.staff === 3, "3 staff profiles created by the auth trigger");
  ok(counts.audit === 0, "seed is not audited");

  console.log("\nServer role (secret key)");
  const serverRead = await as("service_role", { role: "service_role" }, async () => ({
    vehicles: (await one(`select count(*)::int as n from vehicles`)).n,
    customers: (await one(`select count(*)::int as n from customers`)).n,
  }));
  ok(serverRead.vehicles === 30 && serverRead.customers === 40, "server role can read all tables (bypasses RLS)");

  console.log("\nPublic (anon) access");
  const anonVehicles = await as("anon", {}, () => one(`select count(*)::int as n from vehicles`));
  ok(anonVehicles.n === 29, `anon sees only published, non-retired vehicles (${anonVehicles.n})`);
  ok(
    (await err(() => as("anon", {}, () => db.query(`select plate_number from vehicles`))))?.message.includes(
      "permission denied",
    ),
    "anon cannot read plate numbers",
  );
  ok(
    (await err(() => as("anon", {}, () => db.query(`select * from customers`))))?.message.includes("permission denied"),
    "anon cannot read customers",
  );
  ok(
    (await err(() => as("anon", {}, () => db.query(`select * from reservations`))))?.message.includes(
      "permission denied",
    ),
    "anon cannot read reservations",
  );
  ok(
    (await err(() => as("anon", {}, () => db.query(`select submit_reservation_request('{}')`))))?.message.includes(
      "permission denied",
    ),
    "anon cannot call submit_reservation_request directly",
  );
  ok(
    (await err(() => as("anon", {}, () => db.query(`select check_rate_limit('x', 1, 60)`))))?.message.includes(
      "permission denied",
    ),
    "anon cannot call check_rate_limit",
  );
  ok(
    (await err(() =>
      as("anon", {}, () => db.query(`insert into vehicle_categories (slug, name) values ('x', '{"fr":"x"}')`)),
    ))?.message.includes("permission denied"),
    "anon cannot write the catalogue",
  );

  const sandero = await one(`select id from vehicles where slug = 'dacia-sandero-2024-1'`);
  const agency = await one(`select id from locations where type = 'agency'`);
  const airport = await one(`select id from locations where type = 'airport' and city = 'Fès'`);
  const insurance = await one(`select id from extras where code = 'full_insurance'`);

  console.log("\nPricing");
  const q = await as("anon", {}, () =>
    one(`select quote_reservation($1, '2030-03-04 10:00+00', '2030-03-11 10:00+00', $2, $3,
           jsonb_build_array(jsonb_build_object('extra_id', $4::uuid, 'quantity', 1))) as q`,
      [sandero.id, airport.id, agency.id, insurance.id]),
  );
  // 7 days x 250 = 1750; -10% = 175; insurance 7 x 120 = 840; airport pickup 250
  ok(Number(q.q.rental_days) === 7, "7 rental days");
  ok(Number(q.q.subtotal_mad) === 1750, "subtotal 7 x 250 = 1750");
  ok(Number(q.q.discount_mad) === 175, "7+ days discount 10% = 175");
  ok(Number(q.q.extras_total_mad) === 840, "insurance 7 x 120 = 840");
  ok(Number(q.q.fees_mad) === 250, "airport pickup fee 250");
  ok(Number(q.q.total_mad) === 1750 - 175 + 840 + 250, `total = ${q.q.total_mad}`);

  const grace = await one(`select quote_reservation($1, '2030-03-04 10:00+00', '2030-03-07 10:45+00', $2, $2) as q`, [
    sandero.id,
    agency.id,
  ]);
  ok(Number(grace.q.rental_days) === 3, "45 min late return is within the 59 min grace period");

  const duster = await one(`select id from vehicles where slug = 'dacia-duster-2024-1'`);
  const nextYear = new Date().getUTCFullYear() + 1;
  const summer = await one(
    `select quote_reservation($1, '${nextYear}-07-10 10:00+00', '${nextYear}-07-13 10:00+00', $2, $2) as q`,
    [duster.id, agency.id],
  );
  ok(Number(summer.q.daily_rate_mad) === 540, `summer SUV season +35%: 400 -> ${summer.q.daily_rate_mad}`);
  ok(
    (await err(() =>
      db.query(`select quote_reservation($1, '${nextYear}-07-10 10:00+00', '${nextYear}-07-12 10:00+00', $2, $2)`, [
        duster.id,
        agency.id,
      ]),
    ))?.message === "min_days_season",
    "summer season minimum of 3 days enforced",
  );
  const touareg = await one(`select id from vehicles where slug = 'vw-touareg-2023'`);
  ok(
    (await err(() =>
      as("anon", {}, () =>
        db.query(`select quote_reservation($1, '2030-03-04 10:00+00', '2030-03-06 10:00+00', $2, $2)`, [
          touareg.id,
          agency.id,
        ]),
      ),
    ))?.message === "vehicle_not_found",
    "unpublished vehicle cannot be quoted publicly",
  );

  console.log("\nReservation requests (server / service role)");
  const req = (overrides = {}) => ({
    vehicle_id: sandero.id,
    start_at: D(300, 9),
    end_at: D(304, 9),
    pickup_location_id: agency.id,
    return_location_id: agency.id,
    extras: [],
    locale: "fr",
    consent: true,
    customer: {
      full_name: "Test Client",
      phone: "+212699000001",
      email: "test@example.ma",
      date_of_birth: "1990-01-01",
    },
    ...overrides,
  });
  const submit = (p) => as("service_role", { role: "service_role" }, () => one(`select submit_reservation_request($1) as r`, [p]));

  const first = await submit(req());
  ok(/^CRP-[2-9A-HJKMNP-Z]{6}$/.test(first.r.reference), `reference generated (${first.r.reference})`);
  const second = await submit(req({ customer: { ...req().customer, phone: "+212699000002" } }));
  ok(!!second.r.reference, "a second customer can request the same dates (pending requests do not block)");

  ok(
    (await err(() => submit(req({ customer: { ...req().customer, phone: "+212699000003", date_of_birth: "2012-01-01" } }))))
      ?.message === "driver_too_young",
    "minimum driver age enforced",
  );
  ok((await err(() => submit(req({ consent: false }))))?.message === "consent_required", "consent required (Law 09-08)");
  ok(
    (await err(() => submit(req({ start_at: new Date(Date.now() + 3600e3).toISOString(), end_at: D(304, 9) }))))
      ?.message === "too_short_notice",
    "minimum notice enforced",
  );
  await submit(req({ start_at: D(320, 9), end_at: D(324, 9) }));
  await submit(req({ start_at: D(340, 9), end_at: D(344, 9) }));
  ok(
    (await err(() => submit(req({ start_at: D(360, 9), end_at: D(364, 9) }))))?.message ===
      "too_many_pending",
    "max 3 pending requests per phone number",
  );
  const custCount = await one(`select count(*)::int as n from customers where phone = '+212699000001'`);
  ok(custCount.n === 1, "customer de-duplicated by phone");

  console.log("\nWorkflow & double-booking protection");
  const transition = (who, id, to, note = null, aal = "aal1") =>
    as("authenticated", staff(who, aal), () => one(`select (transition_reservation($1, $2, $3)).status as s`, [id, to, note]));

  const c1 = await transition(MANAGER, first.r.id, "confirmed");
  ok(c1.s === "confirmed", "manager confirms request #1");
  const dbl = await err(() => transition(MANAGER, second.r.id, "confirmed"));
  ok(dbl?.code === "23P01", `confirming overlapping request #2 is rejected by the database (${dbl?.code})`);
  ok(
    (await err(() => transition(MANAGER, second.r.id, "rejected")))?.message === "reason_required",
    "rejecting requires a reason",
  );
  ok((await transition(MANAGER, second.r.id, "rejected", "Véhicule déjà réservé")).s === "rejected", "request #2 rejected with reason");
  ok(
    (await err(() => transition(MANAGER, first.r.id, "completed")))?.message === "invalid_transition",
    "invalid transition confirmed -> completed refused",
  );
  ok(
    (await err(() => submit(req({ customer: { ...req().customer, phone: "+212699000009" } }))))?.message ===
      "vehicle_unavailable",
    "new request for a confirmed slot is refused at submission",
  );
  const avail = await as("anon", {}, () =>
    one(`select is_vehicle_available($1, $2, $3) as a`, [sandero.id, D(304, 10), D(306, 9)]),
  );
  ok(avail.a === false, "cleaning buffer (2h) blocks a pickup 1h after return");
  const avail2 = await as("anon", {}, () =>
    one(`select is_vehicle_available($1, $2, $3) as a`, [sandero.id, D(304, 11), D(306, 9)]),
  );
  ok(avail2.a === true, "pickup after the buffer is available");
  const busy = await as("anon", {}, () =>
    db.query(`select * from get_vehicle_busy_ranges($1, $2, $3)`, [sandero.id, D(290, 0), D(310, 0)]),
  );
  ok(busy.rows.length === 1 && Object.keys(busy.rows[0]).length === 2, "busy ranges expose dates only");

  const hist = await one(
    `select count(*)::int as n from reservation_status_history where reservation_id = $1`,
    [first.r.id],
  );
  ok(hist.n === 2, "status history recorded");

  // Cancellation frees the car
  ok((await transition(MANAGER, first.r.id, "cancelled", "Client a annulé")).s === "cancelled", "cancel confirmed reservation");
  const freed = await one(`select is_vehicle_available($1, $2, $3) as a`, [sandero.id, D(300, 9), D(304, 9)]);
  ok(freed.a === true, "cancellation releases the availability block");

  console.log("\nStaff permissions (RLS)");
  const agentCustomers = await as("authenticated", staff(AGENT), () => one(`select count(*)::int as n from customers`));
  ok(agentCustomers.n === 0, "a retired agent reads no customers");
  ok(
    (await err(() =>
      as("authenticated", staff(AGENT), () =>
        db.query(`update vehicles set base_daily_rate_mad = 1 where id = $1`, [sandero.id]),
      ),
    )) === null &&
      Number((await one(`select base_daily_rate_mad from vehicles where id = $1`, [sandero.id])).base_daily_rate_mad) === 250,
    "a retired agent cannot change vehicle prices (RLS filters the update)",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(`update reservations set status = 'confirmed' where id = $1`, [second.r.id]),
      ),
    ))?.message.includes("permission denied"),
    "nobody can change a reservation status without the workflow function",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () => db.query(`update staff_profiles set role = 'owner' where id = $1`, [MANAGER])),
    ))?.message.includes("permission denied"),
    "staff cannot promote themselves",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(AGENT), () =>
        db.query(
          `insert into availability_blocks (vehicle_id, period, kind) values ($1, tstzrange('2031-01-01','2031-01-05'), 'maintenance')`,
          [sandero.id],
        ),
      ),
    ))?.message.includes("row-level security"),
    "a retired agent cannot create maintenance blocks",
  );
  await as("authenticated", staff(MANAGER), () =>
    db.query(
      `insert into availability_blocks (vehicle_id, period, kind, note) values ($1, tstzrange('2031-01-01','2031-01-05'), 'maintenance', 'Vidange')`,
      [sandero.id],
    ),
  );
  ok(true, "manager creates a maintenance block");
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(
          `insert into availability_blocks (vehicle_id, period, kind) values ($1, tstzrange('2031-01-03','2031-01-08'), 'other')`,
          [sandero.id],
        ),
      ),
    ))?.code === "23P01",
    "overlapping maintenance block refused by the database",
  );
  const agentAudit = await as("authenticated", staff(AGENT), () => one(`select count(*)::int as n from audit_log`));
  ok(agentAudit.n === 0, "a retired agent cannot read the audit log");
  await as("authenticated", staff(MANAGER), () =>
    db.query(`update vehicles set base_daily_rate_mad = 260 where id = $1`, [sandero.id]),
  );
  const audit = await as("authenticated", staff(MANAGER), () =>
    one(`select actor_id, before ->> 'base_daily_rate_mad' as b, after ->> 'base_daily_rate_mad' as a
         from audit_log where entity = 'vehicles' order by id desc limit 1`),
  );
  ok(audit?.actor_id === MANAGER && Number(audit.b) === 250 && Number(audit.a) === 260, "price change audited with actor");

  console.log("\nFleet management (phase 2)");
  const economy = await one(`select id from vehicle_categories where slug = 'economy'`);
  const newCar = await as("authenticated", staff(MANAGER), () =>
    one(
      `insert into vehicles (category_id, brand, model, year, plate_number, transmission, fuel_type, seats, doors, base_daily_rate_mad)
       values ($1, 'Citroën', 'C3 Aircross', 2025, '  99999 - أ - 1 ', 'manual', 'diesel', 5, 5, 320)
       returning id, slug, plate_number`,
      [economy.id],
    ),
  );
  ok(newCar.slug === "citroen-c3-aircross-2025", `slug generated by the database (${newCar.slug})`);
  ok(newCar.plate_number === "99999 - أ - 1", "plate number trimmed");
  const dupCar = await as("authenticated", staff(MANAGER), () =>
    one(
      `insert into vehicles (category_id, brand, model, year, plate_number, transmission, fuel_type, seats, doors, base_daily_rate_mad)
       values ($1, 'Citroën', 'C3 Aircross', 2025, '99998-أ-1', 'manual', 'diesel', 5, 5, 320) returning slug`,
      [economy.id],
    ),
  );
  ok(dupCar.slug === "citroen-c3-aircross-2025-2", "duplicate slugs get a suffix");

  const addImg = (n) =>
    as("authenticated", staff(MANAGER), () =>
      one(`insert into vehicle_images (vehicle_id, storage_path) values ($1, $2) returning id, is_cover, sort_order`, [
        newCar.id,
        `vehicles/${newCar.id}/img${n}.webp`,
      ]),
    );
  const img1 = await addImg(1);
  const img2 = await addImg(2);
  const img3 = await addImg(3);
  ok(img1.is_cover && !img2.is_cover && img3.sort_order === 2, "first photo becomes the cover, others are appended");
  await as("authenticated", staff(MANAGER), () => db.query(`select set_vehicle_cover($1)`, [img3.id]));
  const covers = await one(
    `select count(*) filter (where is_cover)::int as n, bool_or(is_cover and id = $2) as img3 from vehicle_images where vehicle_id = $1`,
    [newCar.id, img3.id],
  );
  ok(covers.n === 1 && covers.img3, "exactly one cover after changing it");
  await as("authenticated", staff(MANAGER), () =>
    db.query(`select reorder_vehicle_images($1, $2::uuid[])`, [newCar.id, [img3.id, img1.id, img2.id]]),
  );
  const order = (
    await db.query(`select id from vehicle_images where vehicle_id = $1 order by sort_order`, [newCar.id])
  ).rows.map((r) => r.id);
  ok(order.join() === [img3.id, img1.id, img2.id].join(), "photos reordered atomically");
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(`select reorder_vehicle_images($1, $2::uuid[])`, [newCar.id, [img1.id, img2.id]]),
      ),
    ))?.message === "invalid_images",
    "incomplete reorder list refused",
  );
  ok(
    (await err(() => as("authenticated", staff(AGENT), () => db.query(`select set_vehicle_cover($1)`, [img1.id]))))
      ?.message === "image_not_found",
    "a retired agent cannot change the cover photo (cannot even see it)",
  );
  await as("authenticated", staff(MANAGER), () => db.query(`delete from vehicle_images where id = $1`, [img3.id]));
  const promoted = await one(`select id from vehicle_images where vehicle_id = $1 and is_cover`, [newCar.id]);
  ok(promoted?.id === img1.id, "deleting the cover promotes the next photo");

  // Archive guard: pick any seeded car with an upcoming confirmed booking.
  const busyCar = await one(`
    select v.id from vehicles v
    where exists (select 1 from availability_blocks b where b.vehicle_id = v.id and b.kind = 'reservation' and upper(b.period) > now())
    limit 1`);
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(`update vehicles set deleted_at = now() where id = $1`, [busyCar.id]),
      ),
    ))?.message === "vehicle_has_bookings",
    "a car with upcoming bookings cannot be archived",
  );
  await as("authenticated", staff(MANAGER), () =>
    db.query(`update vehicles set is_published = true, is_featured = true where id = $1`, [newCar.id]),
  );
  await as("authenticated", staff(MANAGER), () =>
    db.query(`update vehicles set deleted_at = now() where id = $1`, [newCar.id]),
  );
  const archived = await one(`select is_published, is_featured from vehicles where id = $1`, [newCar.id]);
  ok(!archived.is_published && !archived.is_featured, "archiving a car unpublishes it");

  console.log("\nReservation operations (phase 5)");
  const customer = await one(`select id from customers where phone = '+212661234501'`);
  const adminBooking = (who, extra) =>
    as("authenticated", staff(who), () =>
      one(`select (r).* from (select create_admin_reservation($1) as r) x`, [
        {
          customer_id: customer.id,
          vehicle_id: sandero.id,
          start_at: D(500, 9),
          end_at: D(505, 9),
          pickup_location_id: agency.id,
          return_location_id: agency.id,
          source: "phone",
          ...extra,
        },
      ]),
    );
  ok(
    (await err(() => adminBooking(AGENT, { daily_rate_mad: 100 })))?.code === "42501",
    "a retired agent cannot create a booking",
  );
  const agreed = await adminBooking(MANAGER, { daily_rate_mad: 200, discount_mad: 50, internal_notes: "Client fidèle" });
  ok(
    agreed.status === "pending" && Number(agreed.total_mad) === 200 * 5 - 50 && agreed.source === "phone",
    `manager books by phone at an agreed price (${agreed.total_mad} MAD)`,
  );
  const confirmedManual = await adminBooking(MANAGER, { start_at: D(520, 9), end_at: D(523, 9), confirm: true });
  ok(confirmedManual.status === "confirmed", "staff booking confirmed immediately");
  const before = await one(`select count(*)::int as n from reservations`);
  ok(
    (await err(() => adminBooking(MANAGER, { start_at: D(521, 9), end_at: D(524, 9), confirm: true })))?.code === "23P01",
    "manual booking over a confirmed one is refused (same rules as the website)",
  );
  ok((await one(`select count(*)::int as n from reservations`)).n === before.n, "refused booking leaves no trace");

  const moved = await as("authenticated", staff(MANAGER), () =>
    one(`select (r).* from (select reschedule_reservation($1, $2, $3) as r) x`, [agreed.id, D(530, 9), D(537, 9)]),
  );
  ok(
    moved.rental_days === 7 && Number(moved.total_mad) === 200 * 7 - 50,
    "rescheduling keeps the agreed daily rate and recomputes the total",
  );
  await as("authenticated", staff(MANAGER), () => db.query(`select transition_reservation($1, 'confirmed')`, [moved.id]));
  const clash = await err(() =>
    as("authenticated", staff(MANAGER), () =>
      db.query(`select reschedule_reservation($1, $2, $3)`, [confirmedManual.id, D(531, 9), D(534, 9)]),
    ),
  );
  ok(clash?.code === "23P01", "moving a confirmed booking onto another one is refused by the database");
  const unchanged = await one(`select start_at from reservations where id = $1`, [confirmedManual.id]);
  ok(new Date(unchanged.start_at).toISOString() === D(520, 9), "a refused move changes nothing");
  const moveBlock = await one(`select upper(period) as u from availability_blocks where reservation_id = $1`, [moved.id]);
  ok(new Date(moveBlock.u) > new Date(D(537, 9)), "the confirmed booking's block follows its dates");

  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(
          `insert into availability_blocks (vehicle_id, period, kind, reason) values ($1, tstzrange($2, $3), 'maintenance', 'Vidange')`,
          [sandero.id, D(521, 0), D(522, 0)],
        ),
      ),
    ))?.code === "23P01",
    "maintenance cannot overlap a confirmed booking",
  );
  await as("authenticated", staff(MANAGER), () =>
    db.query(
      `insert into availability_blocks (vehicle_id, period, kind, reason, note) values ($1, tstzrange($2, $3), 'maintenance', 'Révision', 'Garage partenaire')`,
      [sandero.id, D(560, 0), D(563, 0)],
    ),
  );
  const freeDuringMaintenance = await as("anon", {}, () =>
    one(`select is_vehicle_available($1, $2, $3) as a`, [sandero.id, D(561, 9), D(562, 9)]),
  );
  ok(freeDuringMaintenance.a === false, "a car in maintenance is never offered for those dates");

  console.log("\nPayments and management (phase 6)");
  const receipts = await one(
    `select count(*)::int as n, count(distinct receipt_number)::int as d,
            bool_and(receipt_number ~ '^RC-[0-9]{4}-[0-9]{6}$') as fmt from payments`,
  );
  ok(receipts.n > 0 && receipts.n === receipts.d && receipts.fmt, `existing payments numbered (${receipts.n} unique receipts)`);
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(
          `insert into payments (reservation_id, kind, method, amount_mad, recorded_by) values ($1, 'rental', 'cash', 10, $2)`,
          [confirmedManual.id, MANAGER],
        ),
      ),
    ))?.code === "42501",
    "payments cannot be inserted directly, only through record_payment()",
  );
  const pay = (who, body) =>
    as("authenticated", staff(who), () =>
      one(`select (p).* from (select record_payment($1) as p) x`, [{ reservation_id: confirmedManual.id, method: "cash", ...body }]),
    );
  const payStatus = async () =>
    one(`select payment_status, paid_mad::float as paid, balance_mad::float as balance, deposit_held_mad::float as deposit
           from reservation_payment_summary where reservation_id = $1`, [confirmedManual.id]);
  const total = Number(confirmedManual.total_mad);
  ok((await payStatus()).payment_status === "unpaid", "new booking starts unpaid");
  ok((await err(() => pay(AGENT, { kind: "rental", amount_mad: 10 })))?.code === "42501", "a retired agent cannot record a payment");
  const advance = await pay(MANAGER, { kind: "rental", amount_mad: 500, note: "Avance, client joignable au +212 6 61 23 45 01" });
  ok(
    advance.recorded_by === MANAGER && /^RC-\d{4}-\d{6}$/.test(advance.receipt_number) && (await payStatus()).payment_status === "partially_paid",
    `advance recorded with receipt ${advance.receipt_number} → partially paid`,
  );
  ok(
    (await err(() => pay(MANAGER, { kind: "rental", amount_mad: total })))?.message === "payment_exceeds_total",
    "rental payments cannot exceed the booking total",
  );
  ok(
    (await err(() => pay(MANAGER, { kind: "rental", amount_mad: 10, method: "card", note: "Carte 4111 1111 1111 1111" })))?.code === "23514",
    "a card number in a payment note is refused by the database",
  );
  await pay(MANAGER, { kind: "rental", amount_mad: total - 500, method: "card" });
  const paid = await payStatus();
  ok(paid.payment_status === "paid" && paid.balance === 0, "balance settled → paid");
  await pay(MANAGER, { kind: "deposit", amount_mad: 3000 });
  ok(
    (await err(() => pay(MANAGER, { kind: "deposit_refund", amount_mad: 3500 })))?.message === "refund_exceeds_deposit",
    "cannot give back more deposit than was received",
  );
  ok(
    (await err(() => pay(MANAGER, { kind: "refund", amount_mad: total + 1 })))?.message === "refund_exceeds_paid",
    "cannot refund more than was paid",
  );
  const refund = await pay(MANAGER, { kind: "refund", amount_mad: total, method: "transfer", reference: "VIR-2026-118" });
  ok((await payStatus()).payment_status === "refunded", "full refund → refunded");
  ok(
    (await err(() =>
      as("authenticated", staff(AGENT), () => db.query(`select void_payment($1, 'Erreur de saisie')`, [refund.id])),
    ))?.code === "42501",
    "a retired agent cannot void a payment",
  );
  await as("authenticated", staff(MANAGER), () => db.query(`select void_payment($1, 'Remboursement saisi par erreur')`, [refund.id]));
  const afterVoid = await one(`select voided_by, void_reason from payments where id = $1`, [refund.id]);
  ok(
    afterVoid.voided_by === MANAGER && (await payStatus()).payment_status === "paid",
    "voided payment stays in the ledger but stops counting",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () => db.query(`select void_payment($1, 'Encore')`, [refund.id])),
    ))?.message === "payment_already_voided",
    "a payment cannot be voided twice",
  );
  const summary = await as("authenticated", staff(MANAGER), () => one(`select dashboard_summary(6) as s`));
  ok(
    summary.s.monthly.length === 6 && summary.s.monthly.some((m) => Number(m.booked_mad) > 0) &&
      summary.s.utilization_month >= 0 && summary.s.utilization_month <= 100,
    `dashboard figures computed from real data (utilisation ${summary.s.utilization_month}%)`,
  );
  const anonSummary = await as("anon", {}, () => err(() => db.query(`select dashboard_summary(6)`)));
  ok(anonSummary?.code === "42501", "visitors cannot read dashboard figures");
  const anonPayments = await as("anon", {}, () => err(() => db.query(`select * from reservation_payment_summary`)));
  ok(anonPayments?.code === "42501", "visitors cannot read payment statuses");
  const today = (await one(`select (now() at time zone 'Africa/Casablanca')::date::text as d`)).d;
  const retiredPayments = await as("authenticated", staff(AGENT), () => one(`select count(*)::int as n from payments`));
  ok(retiredPayments.n === 0, "a retired agent reads no payments");
  const totals = await as("authenticated", staff(MANAGER), () =>
    one(`select payment_totals($1::date - 1, $1::date) as t`, [today]),
  );
  // Today: advance + balance (rental) + 3000 deposit; the voided refund is excluded.
  ok(
    Number(totals.t.net_mad) >= total && Number(totals.t.deposits_in_mad) >= 3000,
    `period totals exclude voided payments (net ${totals.t.net_mad} MAD)`,
  );
  const withVoided = await as("authenticated", staff(MANAGER), () =>
    one(`select payment_totals($1::date - 1, $1::date, null, 'refund', true) as t`, [today]),
  );
  ok(Number(withVoided.t.count) >= 1, "voided payments can still be listed on request");

  console.log("\nExpenses, deposits and financial reports");
  const expense = (who, body) =>
    as("authenticated", staff(who), () =>
      one(`select (e).* from (select record_expense($1) as e) x`, [
        { spent_on: today, category: "fuel", amount_mad: 400, method: "cash", description: "Plein Dacia", ...body },
      ]),
    );
  ok(
    (await err(() => expense(AGENT, {})))?.code === "42501",
    "a retired agent cannot record an expense",
  );
  ok(
    (await as("authenticated", staff(AGENT), () => db.query(`select * from expenses`))).rows.length === 0,
    "a retired agent does not see the company's expenses",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(`insert into expenses (spent_on, category, amount_mad, description) values ($1, 'fuel', 10, 'x direct')`, [today]),
      ),
    ))?.code === "42501",
    "expenses cannot be inserted directly, only through record_expense()",
  );
  const fuel = await expense(MANAGER, { vehicle_id: sandero.id });
  const insuranceExpense = await expense(MANAGER, { category: "insurance", amount_mad: 2500, method: "transfer", supplier: "Assureur" });
  ok(fuel.recorded_by === MANAGER && Number(insuranceExpense.amount_mad) === 2500, "a manager records expenses (linked to a car or not)");
  ok(
    (await err(() => expense(MANAGER, { spent_on: D(3, 12).slice(0, 10) })))?.message === "expense_date_invalid",
    "an expense cannot be dated in the future",
  );
  ok(
    (await err(() => expense(MANAGER, { description: "Carte 4111 1111 1111 1111" })))?.code === "23514",
    "a card number in an expense is refused",
  );
  const report = await as("authenticated", staff(MANAGER), () =>
    one(`select financial_report($1::date - 1, $1::date) as r`, [today]),
  );
  const r = report.r;
  ok(
    Number(r.expenses_mad) === 2900 && Number(r.revenue_mad) === Number(totals.t.net_mad) &&
      r.by_category.length === 2 && r.monthly.length >= 1,
    `report: revenue ${r.revenue_mad}, expenses ${r.expenses_mad} MAD, by category and month`,
  );
  const sanderoRow = r.by_vehicle.find((x) => x.vehicle_id === sandero.id);
  ok(sanderoRow && Number(sanderoRow.expenses_mad) === 400, "report attributes expenses to the right car");
  await as("authenticated", staff(MANAGER), () => db.query(`select void_expense($1, 'Saisi deux fois')`, [fuel.id]));
  const afterVoidReport = await as("authenticated", staff(MANAGER), () =>
    one(`select financial_report($1::date - 1, $1::date) as r`, [today]),
  );
  ok(
    Number(afterVoidReport.r.expenses_mad) === 2500 &&
      (await one(`select void_reason from expenses where id = $1`, [fuel.id])).void_reason === "Saisi deux fois",
    "a voided expense stays recorded but stops counting",
  );
  ok(
    (await err(() => as("authenticated", staff(AGENT), () => db.query(`select financial_report(current_date - 30, current_date)`))))
      ?.code === "42501",
    "a retired agent cannot read financial reports",
  );
  ok(
    (await as("anon", {}, () => err(() => db.query(`select financial_report(current_date - 30, current_date)`))))?.code === "42501",
    "visitors cannot read financial reports",
  );
  const held = await as("authenticated", staff(MANAGER), () =>
    one(`select deposit_held_mad::float as d from deposits_held where reservation_id = $1`, [confirmedManual.id]),
  );
  ok(held?.d === 3000, "deposits currently held are listed per booking (3000 MAD)");
  ok(
    (await as("anon", {}, () => err(() => db.query(`select * from deposits_held`))))?.code === "42501",
    "visitors cannot list deposits",
  );
  const expenseAudit = await one(`select count(*)::int as n from audit_log where entity = 'expenses'`);
  ok(expenseAudit.n >= 3, "expenses are written to the audit log");

  console.log("\nNotifications and legal versions (phase 7)");
  await as("service_role", { role: "service_role" }, () =>
    db.query(
      `insert into notification_log (kind, reservation_id, recipient, subject, status, error)
       values ('confirmed', $1, 'client@example.ma', 'Réservation confirmée', 'failed', 'provider_401'),
              ('invitation', null, 'new.agent@example.ma', 'Invitation', 'skipped', 'not_configured')`,
      [confirmedManual.id],
    ),
  );
  const agentSees = await as("authenticated", staff(AGENT), () => one(`select count(*)::int as n, bool_and(reservation_id is not null) as booking_only from notification_log`));
  ok(agentSees.n === 0, "a retired agent sees no e-mails");
  const managerSees = await as("authenticated", staff(MANAGER), () => one(`select count(*)::int as n from notification_log`));
  ok(managerSees.n === 2, "managers see the whole notification log");
  ok(
    (await err(() =>
      as("authenticated", staff(MANAGER), () =>
        db.query(`insert into notification_log (kind, recipient, subject, status) values ('confirmed', 'x@y.ma', 'x', 'sent')`),
      ),
    ))?.code === "42501",
    "the notification log is written by the server only",
  );
  ok(
    (await as("anon", {}, () => err(() => db.query(`select * from notification_log`))))?.code === "42501",
    "visitors cannot read the notification log",
  );
  await as("service_role", { role: "service_role" }, () =>
    db.query(`update reservations set terms_version = 'cgl-2026-12-v0.1', privacy_version = 'privacy-2026-12-v0.1' where id = $1`, [
      confirmedManual.id,
    ]),
  );
  ok(
    (await one(`select terms_version from reservations where id = $1`, [confirmedManual.id])).terms_version === "cgl-2026-12-v0.1",
    "a booking remembers the terms version accepted",
  );

  console.log("\nCustomer reviews");
  const completed = (await db.query(`select id, vehicle_id from reservations where status = 'completed' order by end_at desc limit 2`)).rows;
  ok(completed.length === 2, "seed has completed reservations to review");
  ok(
    (await as("anon", {}, () => err(() => db.query(`select * from reviews`))))?.code === "42501" &&
      (await as("anon", {}, () => err(() => db.query(`select * from review_invitations`))))?.code === "42501",
    "visitors cannot read the review tables directly",
  );
  const emptyPublic = await as("anon", {}, () => one(`select published_reviews(9) as p`));
  ok(Number(emptyPublic.p.count) === 0 && emptyPublic.p.average === null && emptyPublic.p.items.length === 0, "no review → no figures (nothing invented)");
  const invite = (who, id) => as("authenticated", staff(who), () => one(`select create_review_invitation($1) as t`, [id]));
  ok(
    (await err(() => invite(MANAGER, confirmedManual.id)))?.message === "reservation_not_completed",
    "a review link needs a completed rental",
  );
  ok((await err(() => invite(AGENT, completed[0].id)))?.code === "42501", "a retired agent cannot create review links");
  ok((await as("anon", {}, () => err(() => db.query(`select create_review_invitation($1)`, [completed[0].id]))))?.code === "42501", "visitors cannot create review links");
  const firstToken = (await invite(MANAGER, completed[0].id)).t;
  const token = (await invite(MANAGER, completed[0].id)).t;
  ok(typeof token === "string" && token.length >= 40 && token !== firstToken, "a new link replaces the previous one");
  const stored = await one(`select token_hash, expires_at from review_invitations where reservation_id = $1`, [completed[0].id]);
  ok(
    !Buffer.from(stored.token_hash).toString("utf8").includes(token) &&
      new Date(stored.expires_at) > new Date(Date.now() + 29 * 86400e3),
    "only the token's hash is stored; the link expires after 30 days",
  );
  const info = (t) => as("anon", {}, () => one(`select review_invitation_info($1) as i`, [t]));
  ok((await info(firstToken)).i.state === "invalid", "the replaced link no longer works");
  const valid = (await info(token)).i;
  ok(valid.state === "valid" && valid.first_name && !("phone" in valid) && !("email" in valid), "the form only gets a first name and the car");
  ok((await info("x".repeat(43))).i.state === "invalid", "an unknown token is refused");
  const submitReview = (t, body) =>
    as("anon", {}, () => db.query(`select submit_review($1, $2)`, [t, { display_name: "Nadia B.", rating: 5, comment: "Voiture propre, accueil parfait.", ...body }]));
  ok((await err(() => submitReview(token, { comment: "Super, voir www.spam-site.com" })))?.code === "23514", "links are refused in reviews");
  ok((await err(() => submitReview(token, { rating: 6 })))?.code === "23514", "a rating is between 1 and 5");
  await submitReview(token, { city: "Meknès", show_vehicle: true, locale: "fr" });
  const pending = await one(`select id, status, vehicle_id from reviews where reservation_id = $1`, [completed[0].id]);
  ok(pending.status === "pending" && pending.vehicle_id === completed[0].vehicle_id, "a submitted review waits for moderation");
  ok(Number((await as("anon", {}, () => one(`select published_reviews(9) as p`))).p.count) === 0, "pending reviews are not public");
  ok((await err(() => submitReview(token, {})))?.message === "review_already_submitted", "a link works only once");
  ok((await err(() => invite(MANAGER, completed[0].id)))?.message === "review_already_submitted", "no second link once reviewed");
  ok(
    (await as("anon", {}, () => err(() => db.query(`select moderate_review($1, 'approved')`, [pending.id]))))?.code === "42501",
    "visitors cannot moderate",
  );
  ok(
    (await err(() => as("authenticated", staff(AGENT), () => db.query(`select moderate_review($1, 'approved')`, [pending.id]))))?.code === "42501",
    "a retired agent cannot moderate",
  );
  await as("authenticated", staff(MANAGER), () => db.query(`select moderate_review($1, 'approved')`, [pending.id]));
  const pub = (await as("anon", {}, () => one(`select published_reviews(9) as p`))).p;
  ok(
    Number(pub.count) === 1 && Number(pub.average) === 5 && pub.items[0].vehicle && pub.items[0].city === "Meknès" &&
      !("reservation_id" in pub.items[0]),
    "an approved review is public, with real average and count",
  );
  await as("authenticated", staff(MANAGER), () => db.query(`select moderate_review($1, 'rejected', 'Hors sujet')`, [pending.id]));
  ok(Number((await as("anon", {}, () => one(`select published_reviews(9) as p`))).p.count) === 0, "a rejected review disappears");
  const expiring = (await invite(MANAGER, completed[1].id)).t;
  await db.query(`update review_invitations set expires_at = now() - interval '1 minute' where reservation_id = $1`, [completed[1].id]);
  ok((await info(expiring)).i.state === "expired", "an expired link is detected");
  ok((await err(() => submitReview(expiring, {})))?.message === "review_invite_expired", "an expired link cannot be used");
  await as("authenticated", staff(MANAGER), () => db.query(`select delete_review($1)`, [pending.id]));
  ok(
    (await one(`select count(*)::int as n from reviews where id = $1`, [pending.id])).n === 0 &&
      (await one(`select count(*)::int as n from audit_log where entity = 'reviews'`)).n >= 3,
    "a manager can delete a review; every step is in the audit log",
  );

  console.log("\nAccount security");
  await db.query(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [OWNER]);
  const ownerAal1 = await as("authenticated", staff(OWNER, "aal1"), () => one(`select count(*)::int as n from customers`));
  ok(ownerAal1.n === 0, "owner with MFA enrolled sees nothing until second factor is verified (aal1)");
  const ownerAal2 = await as("authenticated", staff(OWNER, "aal2"), () => one(`select count(*)::int as n from customers`));
  ok(ownerAal2.n > 0, "owner sees data after MFA (aal2)");
  ok(
    (await err(() =>
      as("authenticated", staff(OWNER, "aal2"), () =>
        db.query(`select admin_update_staff($1, 'manager', true)`, [OWNER]),
      ),
    ))?.message === "last_owner",
    "the last owner cannot be demoted",
  );
  await as("authenticated", staff(OWNER, "aal2"), () =>
    db.query(`select admin_update_staff($1, 'manager', false)`, [MANAGER]),
  );
  const deactivated = await as("authenticated", staff(MANAGER), () => one(`select count(*)::int as n from customers`));
  ok(deactivated.n === 0, "a deactivated staff member immediately loses access");
  ok(
    (await err(() =>
      as("authenticated", staff(AGENT), () => db.query(`select admin_update_staff($1, 'owner', true)`, [AGENT])),
    ))?.code === "42501",
    "only the owner manages the team",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(OWNER, "aal2"), () => db.query(`select admin_update_staff($1, 'agent', true)`, [AGENT])),
    ))?.message === "role_retired",
    "the agent role cannot be reactivated",
  );
  ok(
    (await err(() =>
      as("authenticated", staff(OWNER, "aal2"), () => db.query(`select admin_update_staff($1, 'agent', false)`, [MANAGER])),
    ))?.message === "role_retired",
    "nobody can be given the retired agent role",
  );
  ok(
    (await err(() => db.query(`update staff_profiles set is_active = true where id = $1`, [AGENT])))?.code === "23514",
    "the database refuses any active agent",
  );
  await as("authenticated", staff(OWNER, "aal2"), () => db.query(`select admin_update_staff($1, 'manager', true)`, [AGENT]));
  ok(
    (await as("authenticated", staff(AGENT), () => one(`select count(*)::int as n from customers`))).n > 0,
    "a former agent can be brought back as a manager",
  );
  await as("authenticated", staff(OWNER, "aal2"), () => db.query(`select admin_update_staff($1, 'owner', true)`, [AGENT]));
  ok(
    (await err(() =>
      as("authenticated", staff(OWNER, "aal2"), () => db.query(`select admin_update_staff($1, 'manager', true)`, [OWNER])),
    ))?.message === "cannot_change_self",
    "an owner cannot change their own role or deactivate themselves",
  );

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
