// =============================================================================
// Independent backup of the HOSTED Supabase project configured in an env file.
//
//   npm run db:backup                      # all tables → backups/<date-time>/
//   npm run db:backup -- --with-files      # + Storage files (photos, ID scans)
//   npm run db:backup -- --env .env.production.local
//
// Read-only. Uses the secret key (server only), so the output contains
// PERSONAL DATA (customers, ID numbers, documents): keep it encrypted, off
// shared drives, and delete old copies (law 09-08 retention). The backups/
// folder is git-ignored.
//
// This complements — does not replace — Supabase's own backups (Pro plan:
// daily, restorable from the dashboard). Restoring from this export is a
// manual operation (see docs/PRODUCTION.md, "Sauvegardes").
// =============================================================================
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const root = join(import.meta.dirname, "..", "..");
const args = process.argv.slice(2);
const envArg = args.indexOf("--env");
const envFile = join(root, envArg >= 0 ? args[envArg + 1] : ".env.local");
const withFiles = args.includes("--with-files");

if (!existsSync(envFile)) {
  console.error(`Missing ${envFile}`);
  process.exit(1);
}
process.loadEnvFile(envFile);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required.");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// Every business table, parents first (the order a restore would need).
const TABLES = [
  ["staff_profiles", "id"],
  ["company_settings", "id"],
  ["vehicle_categories", "id"],
  ["locations", "id"],
  ["vehicles", "id"],
  ["vehicle_images", "id"],
  ["seasonal_rates", "id"],
  ["duration_discounts", "id"],
  ["extras", "id"],
  ["customers", "id"],
  ["customer_documents", "id"],
  ["reservations", "id"],
  ["reservation_extras", "reservation_id"],
  ["reservation_status_history", "id"],
  ["availability_blocks", "id"],
  ["payments", "id"],
  ["expenses", "id"],
  ["notification_log", "id"],
  ["audit_log", "id"],
];
const BUCKETS = ["vehicle-images", "customer-documents"];
const PAGE = 1000;

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = join(root, "backups", stamp);
mkdirSync(out, { recursive: true });

const manifest = { project: new URL(url).host, created_at: new Date().toISOString(), tables: {}, files: {} };

for (const [table, key] of TABLES) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from(table).select("*").order(key).range(from, from + PAGE - 1);
    if (error) {
      console.error(`✗ ${table}: ${error.message}`);
      process.exit(1);
    }
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  writeFileSync(join(out, `${table}.json`), JSON.stringify(rows, null, 1));
  manifest.tables[table] = rows.length;
  console.log(`✓ ${table.padEnd(28)} ${rows.length}`);
}

async function listAll(bucket, prefix = "") {
  const found = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await db.storage.from(bucket).list(prefix, { limit: 100, offset });
    if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) found.push(...(await listAll(bucket, path))); // folder
      else found.push(path);
    }
    if (data.length < 100) break;
  }
  return found;
}

for (const bucket of BUCKETS) {
  const paths = await listAll(bucket);
  manifest.files[bucket] = paths.length;
  if (withFiles) {
    for (const path of paths) {
      const { data, error } = await db.storage.from(bucket).download(path);
      if (error) {
        console.error(`✗ ${bucket}/${path}: ${error.message}`);
        process.exit(1);
      }
      const target = join(out, "storage", bucket, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, Buffer.from(await data.arrayBuffer()));
    }
  }
  console.log(`${withFiles ? "✓" : "·"} storage ${bucket.padEnd(20)} ${paths.length} file(s)${withFiles ? "" : " (listed, use --with-files to download)"}`);
}

writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`\nBackup written to ${out}\nContains personal data: store it encrypted and delete old copies.`);
