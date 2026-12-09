/** BULK263 one-time source sweep. Static findings are not a substitute for HTTP/DB/browser E2E. */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative, dirname } from "node:path";
const root = process.cwd();
const dirs = ["src/components", "src/app", "src/lib"];
const files = [];
function walk(dir) {
  try { for (const ent of readdirSync(join(root, dir), { withFileTypes: true })) {
    const next = join(dir, ent.name);
    if (ent.isDirectory()) walk(next);
    else if (/\.(?:ts|tsx|js|jsx)$/.test(ent.name) && !/\.test\.|\.spec\./.test(ent.name)) files.push(next);
  }} catch { /* directory may be absent in other SourceIndia layouts */ }
}
for (const d of dirs) walk(d);
const matches = [];
const rawAdminWrites = [];
const queryRisks = [];
for (const file of files) {
  const s = readFileSync(join(root, file), "utf8");
  const client = /^\s*["']use client["'];?/m.test(s.slice(0, 250));
  const admin = /(?:^|[/\\])admin(?:[/\\]|$)/i.test(file) || /\bfrom\s+["']@\/lib\/adminBulk(?:259Crud|260Actions)["']/.test(s);
  const calls = (s.match(/\b(?:apiFetch|lifecycleFetch|fetch)\s*(?:<[^\n]*?>)?\s*\(/g) ?? []).length;
  if (calls && client) matches.push({ file, admin, calls });
  if (client && admin) {
    // Direct browser calls with literal /v2/api URL + explicit mutating method.
    const direct = /\bfetch\s*\(\s*[`"']\/?v2\/api\//g;
    if (direct.test(s) && /\bmethod\s*:\s*[`"'](?:POST|PUT|PATCH|DELETE)/i.test(s)) {
      rawAdminWrites.push({file, detail: "Direct fetch('/v2/api/...') and mutating method; review call site"});
    }
  }
  if (client) {
    for (const needle of ["is_approve=", "getDeleted=", "status=", "variant="]) {
      if (s.includes(needle) && /\b(?:fetch|apiFetch|lifecycleFetch)\b/.test(s)) {
        queryRisks.push({ file, query: needle, note: "Review server contract for generated query values; static occurrence is not an HTTP failure" });
      }
    }
  }
}
const report = {
  generated_at: new Date().toISOString(), files_scanned: files.length,
  client_fetch_files: matches.length, client_fetch_calls: matches.reduce((sum,x)=>sum+x.calls,0),
  raw_admin_write_candidates: rawAdminWrites, query_candidates: queryRisks,
  fixed_routes: ["admin/product-company-options", "products/server-side", "admin/native-write", "adminBulk259Crud", "adminBulk260Actions", "lifecycleFetch"],
  limitations: "Static sweep detects likely literals, not all runtime URL construction, API 400/401 causes, or successful writes. Live signed E2E is required."
};
const file = join(root,"migration/reports/bulk263-client-fetch-sweep.json");
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(`BULK263 source sweep: ${report.files_scanned} TS/JS files, ${report.client_fetch_calls} client fetch calls, ${rawAdminWrites.length} direct Admin write candidates; report: migration/reports/bulk263-client-fetch-sweep.json`);
if (rawAdminWrites.length) for (const item of rawAdminWrites) console.warn(`REVIEW: ${item.file} — ${item.detail}`);
