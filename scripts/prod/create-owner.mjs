#!/usr/bin/env node
/**
 * Create the FIRST owner account of a new (production) project.
 * Afterwards, the owner invites the rest of the team from the Équipe page.
 *
 *   node scripts/prod/create-owner.mjs <env-file> <email> "<Full name>"
 *
 * - Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and NEXT_PUBLIC_SITE_URL
 *   from <env-file> (a local file you never commit), never from arguments.
 * - Refuses to run if an owner already exists.
 * - Prints a ONE-TIME link (valid 1 hour) to choose the password. It is shown
 *   once in this terminal only: open it yourself, do not paste it anywhere.
 */
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const [file, email, ...nameParts] = process.argv.slice(2);
const fullName = nameParts.join(" ").trim();
if (!file || !email || fullName.length < 2) {
  console.error('Usage: node scripts/prod/create-owner.mjs <env-file> <email> "<Full name>"');
  process.exit(2);
}
if (!existsSync(file)) {
  console.error(`File not found: ${file}`);
  process.exit(2);
}
const env = Object.fromEntries(
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "NEXT_PUBLIC_SITE_URL"]) {
  if (!env[k]) {
    console.error(`Missing ${k} in ${file}`);
    process.exit(2);
  }
}

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { count, error: countError } = await admin
  .from("staff_profiles")
  .select("id", { count: "exact", head: true })
  .eq("role", "owner");
if (countError) {
  console.error("Cannot read staff_profiles — are the migrations applied?", countError.message);
  process.exit(1);
}
if ((count ?? 0) > 0) {
  console.error("An owner already exists. Invite other people from the Équipe page instead.");
  process.exit(1);
}

// app_metadata.staff_role is read by the database trigger to create the profile.
const { data: created, error } = await admin.auth.admin.createUser({
  email,
  email_confirm: false,
  app_metadata: { staff_role: "owner", full_name: fullName },
});
if (error || !created?.user) {
  console.error("Could not create the account:", error?.message ?? "unknown error");
  process.exit(1);
}

const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "invite", email });
if (linkError || !link?.properties?.hashed_token) {
  console.error("Account created but the link could not be generated:", linkError?.message ?? "unknown error");
  process.exit(1);
}
const url = new URL("/auth/callback", env.NEXT_PUBLIC_SITE_URL);
url.searchParams.set("token_hash", link.properties.hashed_token);
url.searchParams.set("type", "invite");
url.searchParams.set("next", "/fr/admin");

console.log(`Owner account created for ${fullName}.`);
console.log("Open this one-time link yourself within 1 hour to choose the password, then enable two-step verification:");
console.log(url.toString());
