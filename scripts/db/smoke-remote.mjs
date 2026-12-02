// =============================================================================
// Smoke test against the HOSTED Supabase project configured in .env.local.
//
//   npm run db:smoke
//
// Read-only apart from: signing in/out with demo accounts, and (only if public
// sign-up is wrongly enabled) deleting the probe user it managed to create.
// =============================================================================
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const root = join(import.meta.dirname, "..", "..");
const envFile = join(root, ".env.local");
if (!existsSync(envFile)) {
  console.error("Missing .env.local — see docs/SUPABASE_SETUP.md step 2.");
  process.exit(1);
}
process.loadEnvFile(envFile);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !publishable || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY are required.");
  process.exit(1);
}
if (publishable.startsWith("sb_secret_")) {
  console.error("DANGER: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contains a SECRET key. It would be shipped to browsers. Fix .env.local.");
  process.exit(1);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const anon = () => createClient(url, publishable, opts);
const admin = createClient(url, secret, opts);

// Demo password is documented once, in the seed file header.
// Override with SMOKE_AGENT_PASSWORD once the demo passwords have been changed.
const seedHeader = readFileSync(join(root, "supabase", "seed.sql"), "utf8");
const demoPassword = process.env.SMOKE_AGENT_PASSWORD || seedHeader.match(/password for all three: (\S+)\)/)?.[1];

let passes = 0;
let failures = 0;
let skipped = 0;
const ok = (cond, label) => {
  if (cond) passes++;
  else failures++;
  console.log(`  ${cond ? "✓" : "✗"} ${label}`);
};
const skip = (label) => {
  skipped++;
  console.log(`  - ${label} (skipped)`);
};
const denied = (error) => !!error && (error.code === "42501" || /permission denied/i.test(error.message));

async function main() {
  console.log(`Project: ${new URL(url).host}\n`);
  if (/^(127\.0\.0\.1|localhost)/.test(new URL(url).hostname)) {
    console.error("NEXT_PUBLIC_SUPABASE_URL points to a local address. Use your hosted project URL (https://<ref>.supabase.co).");
    process.exit(1);
  }
  try {
    await fetch(`${url}/auth/v1/health`, { headers: { apikey: publishable } });
  } catch {
    console.error(`Cannot reach ${url}. Check NEXT_PUBLIC_SUPABASE_URL and your connection.`);
    process.exit(1);
  }

  console.log("Keys");
  const { error: adminErr } = await admin.auth.admin.listUsers({ perPage: 1 });
  ok(!adminErr, "secret key is a valid server key");

  console.log("\nPublic visitor (publishable key)");
  const pub = anon();
  const { data: vehicles, error: vErr } = await pub.from("vehicles").select("id, slug, is_published");
  ok(!vErr, `reads the fleet (${vehicles?.length ?? 0} published vehicles)`);
  ok((vehicles ?? []).every((v) => v.is_published), "only published vehicles are visible");
  ok(denied((await pub.from("vehicles").select("plate_number").limit(1)).error), "cannot read plate numbers");
  ok(denied((await pub.from("customers").select("id").limit(1)).error), "cannot read customers");
  ok(denied((await pub.from("reservations").select("id").limit(1)).error), "cannot read reservations");
  ok(denied((await pub.rpc("submit_reservation_request", { p: {} })).error), "cannot submit to the database directly");
  ok(denied((await pub.rpc("check_rate_limit", { p_key: "x", p_max: 1, p_window_seconds: 60 })).error), "cannot use server utilities");

  const seeded = (vehicles ?? []).some((v) => v.slug === "dacia-sandero-2024-1");
  if (seeded) {
    const vehicleId = vehicles.find((v) => v.slug === "dacia-sandero-2024-1").id;
    const { data: loc } = await pub.from("locations").select("id").eq("type", "agency").limit(1).single();
    const start = new Date(Date.now() + 400 * 864e5);
    start.setUTCHours(9, 0, 0, 0);
    const end = new Date(start.getTime() + 7 * 864e5);
    const { data: quote, error: qErr } = await pub.rpc("quote_reservation", {
      p_vehicle_id: vehicleId,
      p_start_at: start.toISOString(),
      p_end_at: end.toISOString(),
      p_pickup_location_id: loc.id,
      p_return_location_id: loc.id,
    });
    ok(!qErr && quote?.rental_days === 7 && Number(quote.discount_percent) === 10, `server-side quote works (${quote?.total_mad} MAD for 7 days)`);
  } else {
    skip("quote check — demo data not loaded");
  }

  console.log("\nAuth settings");
  const probeEmail = `signup-probe-${randomUUID().slice(0, 8)}@example.com`;
  const { data: signUp, error: signUpErr } = await anon().auth.signUp({ email: probeEmail, password: "Probe-Password-123" });
  const created = signUp?.user?.id;
  ok(!!signUpErr && !created, "public sign-up is disabled");
  if (created) await admin.auth.admin.deleteUser(created);

  console.log("\nStorage");
  const { data: buckets } = await admin.storage.listBuckets();
  const byId = Object.fromEntries((buckets ?? []).map((b) => [b.id, b]));
  ok(byId["vehicle-images"]?.public === true, "vehicle-images bucket is public (marketing photos)");
  ok(byId["customer-documents"]?.public === false, "customer-documents bucket is private (ID documents)");

  console.log("\nStaff permissions (demo accounts)");
  if (!seeded || !demoPassword) {
    skip("staff checks — demo data not loaded");
  } else {
    // The agent role is retired: its demo account is deactivated and blocked.
    const retired = anon();
    const { error: retiredErr } = await retired.auth.signInWithPassword({ email: "agent@carrental.test", password: demoPassword });
    ok(!!retiredErr, "the retired demo agent can no longer sign in");

    const manager = anon();
    const { error: loginErr } = await manager.auth.signInWithPassword({ email: "manager@carrental.test", password: demoPassword });
    ok(!loginErr, `demo manager signs in${loginErr ? ` (${loginErr.status} ${loginErr.code ?? loginErr.message})` : ""}`);
    if (!loginErr) {
      const { count } = await manager.from("customers").select("id", { count: "exact", head: true });
      ok((count ?? 0) > 0, `manager reads customers (${count})`);

      const { error: statusErr } = await manager.from("reservations").update({ status: "cancelled" }).eq("status", "pending");
      ok(denied(statusErr), "nobody changes a reservation status outside the workflow");

      const { error: payErr } = await manager.from("payments").insert({ reservation_id: crypto.randomUUID(), kind: "rental", method: "cash", amount_mad: 1 });
      ok(denied(payErr), "payments are written only through record_payment()");

      const { error: reviewErr } = await manager.from("reviews").update({ status: "approved" }).eq("status", "pending");
      ok(denied(reviewErr), "reviews are moderated only through moderate_review()");
      await manager.auth.signOut();
    }
  }

  console.log("\nCustomer reviews (public)");
  {
    const visitor = anon();
    const { data: pub, error: pubErr } = await visitor.rpc("published_reviews", { p_limit: 3 });
    ok(!pubErr && typeof pub?.count === "number", `visitors read published reviews only (${pub?.count ?? "?"})`);
    const { error: tableErr } = await visitor.from("reviews").select("id").limit(1);
    ok(denied(tableErr), "visitors cannot read the reviews table");
    const { error: invErr } = await visitor.from("review_invitations").select("id").limit(1);
    ok(denied(invErr), "visitors cannot read review invitations");
    const { data: info } = await visitor.rpc("review_invitation_info", { p_token: "x".repeat(43) });
    ok(info?.state === "invalid", "an unknown review link is refused");
    const { error: payErr } = await visitor.from("payments").select("id").limit(1);
    ok(denied(payErr), "visitors cannot read payments");
  }

  console.log(`\n${passes} passed, ${failures} failed, ${skipped} skipped`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
