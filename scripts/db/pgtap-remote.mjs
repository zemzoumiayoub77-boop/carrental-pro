// =============================================================================
// Run the pgTAP suites against the LINKED hosted project — without Docker.
//
//   npm run db:test:remote
//
// `supabase test db --remote` needs Docker (it runs pg_prove in a container),
// and `supabase db query` only returns the LAST statement's result. So each
// test file is rewritten into a temporary function that:
//   1. runs every statement inside a sub-transaction,
//   2. collects the TAP output in a variable,
//   3. raises an exception to ROLL BACK everything (no test data is kept),
//   4. returns the TAP output as the final result.
// =============================================================================
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const root = join(import.meta.dirname, "..", "..");
const testsDir = join(root, "supabase", "tests", "database");
const MARKER = "__crp_tests_rolled_back__";

/** Split on statement-ending semicolons, ignoring those inside $$ … $$. */
function statements(sql) {
  const out = [];
  let current = "";
  let inDollar = false;
  for (const line of sql.split(/\r?\n/)) {
    if (/^\s*--/.test(line) && !inDollar) continue;
    current += line + "\n";
    const dollars = (line.match(/\$\$/g) ?? []).length;
    if (dollars % 2 === 1) inDollar = !inDollar;
    if (!inDollar && /;\s*$/.test(line)) {
      out.push(current.trim().replace(/;\s*$/, ""));
      current = "";
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

const TAP_CALL = /^select\s+(plan|ok|is|isnt|throws_ok|lives_ok|results_eq|has_table|has_function)\s*\(/i;

function toPlpgsql(stmt) {
  const s = stmt.trim();
  if (/^(begin|rollback|commit)$/i.test(s)) return null;
  if (/^select\s+\*\s+from\s+finish\(\)$/i.test(s)) {
    return "out := out || coalesce((select string_agg(f, chr(10)) from finish() f), '') || chr(10);";
  }
  if (TAP_CALL.test(s)) return `out := out || (${s.replace(/^select\s+/i, "")}) || chr(10);`;
  if (/^select\s+set_config\(/i.test(s)) return `perform ${s.replace(/^select\s+/i, "")};`;
  return `${s};`;
}

function buildRunner(sql) {
  const body = statements(sql).map(toPlpgsql).filter(Boolean).join("\n      ");
  if (body.includes("$run$")) throw new Error("Test file must not contain $run$");
  return `
create or replace function pg_temp.crp_run_tap() returns text language plpgsql as $run$
declare
  out text := '';
begin
  begin
      ${body}
      reset role;
      raise exception '${MARKER}';
  exception when others then
    if sqlerrm <> '${MARKER}' then
      out := out || 'not ok - runner aborted: ' || sqlerrm || chr(10);
    end if;
  end;
  return out;
end;
$run$;
select pg_temp.crp_run_tap() as tap;
`;
}

const files = readdirSync(testsDir).filter((f) => f.endsWith(".test.sql")).sort();
const tmp = mkdtempSync(join(tmpdir(), "crp-pgtap-"));
let failed = 0;

try {
  for (const file of files) {
    console.log(`\n# ${file}`);
    const runnerPath = join(tmp, file.replace(".test.sql", ".runner.sql"));
    writeFileSync(runnerPath, buildRunner(readFileSync(join(testsDir, file), "utf8")));
    if (process.argv.includes("--print")) {
      console.log(readFileSync(runnerPath, "utf8"));
      continue;
    }

    const raw = execFileSync(
      process.platform === "win32" ? "npx.cmd" : "npx",
      ["supabase", "db", "query", "--remote", "--yes", "--output-format", "json", "-f", runnerPath],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" },
    );
    const json = JSON.parse(raw.slice(raw.indexOf("{")));
    const tap = json.rows?.[0]?.tap ?? "";
    console.log(tap.trim());

    const planned = Number(tap.match(/^1\.\.(\d+)/m)?.[1] ?? 0);
    const oks = (tap.match(/^ok \d+/gm) ?? []).length;
    const notOks = (tap.match(/^not ok/gm) ?? []).length;
    if (notOks || !planned || oks !== planned) failed++;
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} test file(s) failed` : "\nAll pgTAP tests passed (all changes rolled back)");
process.exit(failed ? 1 : 0);
