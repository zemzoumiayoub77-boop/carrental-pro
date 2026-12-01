#!/usr/bin/env node
/**
 * Production environment check — prints NO secret, only pass/fail per rule.
 *
 *   node scripts/prod/check-env.mjs                    # checks process.env (e.g. in CI / on the host)
 *   node scripts/prod/check-env.mjs .env.production    # checks a local file you will NOT commit
 *
 * Also compares against .env.local (development) to make sure no development
 * key is reused in production. Exit code 1 if any rule fails.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

function parseEnvFile(path) {
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

const file = process.argv[2];
if (file && !existsSync(file)) {
  console.error(`File not found: ${file}`);
  process.exit(2);
}
const env = file ? parseEnvFile(file) : process.env;
const dev = existsSync(".env.local") ? parseEnvFile(".env.local") : {};
const devRef = existsSync("supabase/.temp/project-ref") ? readFileSync("supabase/.temp/project-ref", "utf8").trim() : null;
const hash = (v) => (v ? createHash("sha256").update(v).digest("hex") : null);
const isTestKey = (k) => !!k && /^[123]x0{20,}AA$/.test(k);

const results = [];
const check = (ok, label, hint = "") => results.push({ ok: !!ok, label, hint });
const get = (k) => (env[k] ?? "").trim();
const url = (v) => {
  try {
    return new URL(v);
  } catch {
    return null;
  }
};

// Environment
check(get("APP_ENV") === "production", "APP_ENV is production", "set APP_ENV=production");

// Site
const site = url(get("NEXT_PUBLIC_SITE_URL"));
check(site && site.protocol === "https:" && !/localhost|127\.0\.0\.1/.test(site.hostname), "NEXT_PUBLIC_SITE_URL is the public https domain");

// Supabase
const sb = url(get("NEXT_PUBLIC_SUPABASE_URL"));
check(sb && sb.protocol === "https:" && sb.hostname.endsWith(".supabase.co"), "NEXT_PUBLIC_SUPABASE_URL is a hosted Supabase project");
check(!(sb && devRef && sb.hostname.startsWith(`${devRef}.`)), "Supabase project is NOT the development project", "create a separate production project");
check(/^sb_publishable_/.test(get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")), "publishable key present (sb_publishable_…)");
check(get("SUPABASE_SECRET_KEY").length >= 20, "secret key present");
check(
  !dev.SUPABASE_SECRET_KEY || hash(dev.SUPABASE_SECRET_KEY) !== hash(get("SUPABASE_SECRET_KEY")),
  "secret key differs from the development key",
);
check(get("AUTH_REQUIRE_OWNER_MFA") !== "false", "owner two-step verification required (AUTH_REQUIRE_OWNER_MFA not false)");

// Turnstile
const tsSite = get("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
const tsSecret = get("TURNSTILE_SECRET_KEY");
check(tsSite && tsSecret, "Turnstile site key and secret present");
check(!isTestKey(tsSite) && !isTestKey(tsSecret), "Turnstile keys are real (not Cloudflare test keys)");
check(!dev.TURNSTILE_SECRET_KEY || hash(dev.TURNSTILE_SECRET_KEY) !== hash(tsSecret), "Turnstile secret differs from development");

// E-mail
const from = get("EMAIL_FROM");
check(/^re_/.test(get("RESEND_API_KEY")), "Resend API key present (re_…)", "without it e-mails are logged as not sent");
check(/@[a-z0-9.-]+\.[a-z]{2,}>?$/i.test(from) && !/your-domain|example\.|localhost/i.test(from), "EMAIL_FROM uses a real domain", "the domain must be verified in Resend");
check(!dev.RESEND_API_KEY || hash(dev.RESEND_API_KEY) !== hash(get("RESEND_API_KEY")), "Resend key differs from development");

// No secret exposed to the browser by mistake
const leaked = Object.keys(env).filter((k) => k.startsWith("NEXT_PUBLIC_") && /SECRET|SERVICE_ROLE|RESEND|PASSWORD/i.test(k));
check(leaked.length === 0, "no secret variable prefixed with NEXT_PUBLIC_", leaked.join(", "));

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "  ✓" : "  ✗"} ${r.label}${!r.ok && r.hint ? `  → ${r.hint}` : ""}`);
}
console.log(`\n${results.length - failed} passed, ${failed} failed${file ? ` (${file})` : " (process environment)"}`);
process.exit(failed ? 1 : 0);
