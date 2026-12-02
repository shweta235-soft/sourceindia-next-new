import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const files = [
  'src/lib/api.ts', 'src/lib/adminSession.ts',
  'src/app/admin/circular-data/route.ts',
  'src/app/admin/enquiry-data/route.ts',
  'src/app/admin/home-settings-data/route.ts',
  'src/app/admin/mail-history-data/route.ts',
  'src/app/admin/management-data/route.ts',
  'src/app/admin/member-data/route.ts',
  'src/app/admin/menu-data/route.ts',
  'src/app/admin/report-data/route.ts',
];
const modifiedPaths = [files[0], files[4]];
const read = p => readFileSync(join(root, p), 'utf8');
function assert(condition, message) { if (!condition) throw new Error(`BULK210: ${message}`); }
function countOccurrences(str, needle) { return str.split(needle).length - 1; }
function prepareApi(source) {
  if (source.includes('const nativeApiPath = "/v2/api";')) {
    assert(source.includes('SOURCEINDIA_NEXT_ORIGIN') && source.includes(': nativeApiPath;'), 'api.ts appears partially patched');
    return source;
  }
  assert(source.includes('export async function apiFetch') && source.includes('export function getApiBaseUrl'), 'api.ts exports differ');
  const lines = source.split('\n');
  const matches = lines.map((s, i) => [s,i]).filter(([s]) => s.trim().startsWith('const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace('));
  assert(matches.length === 1, 'api.ts expected single original base');
  const expected = 'const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/$/, "");';
  assert(matches[0][0].trim() === expected, 'api.ts base expression changed; refusing patch');
  lines[matches[0][1]] = [
    '/* BULK210: browser fetches native same-origin APIs. Server retains configured origin',
    ' * or legacy compatibility until server-only native origin is explicitly configured. */',
    'const nativeApiPath = "/v2/api";',
    'const serverOrigin = process.env.SOURCEINDIA_NEXT_ORIGIN?.replace(/\\/+$/, "");',
    'const legacyServerBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");',
    'const base = typeof window === "undefined"',
    '  ? (serverOrigin ? `${serverOrigin}${nativeApiPath}` : legacyServerBase)',
    '  : nativeApiPath;',
  ].join('\n');
  return lines.join('\n');
}
function prepareHome(source) {
  if (source.includes('const response = await getHome();')) {
    assert(source.includes('import { getHome } from "@/lib/localBulk136Settings";') && !source.includes('fetch(`${base}/settings/home`'), 'home-settings appears partially patched');
    return source;
  }
  const imp = 'import { homeSections } from "@/lib/adminHomeSettings";';
  assert(source.includes(imp) && countOccurrences(source, imp) === 1, 'home-settings import anchor missing');
  assert(source.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)'), 'home-settings admin guard missing');
  const start = source.indexOf('const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(');
  const tail = 'const data: unknown = await response.json();';
  const end = source.indexOf(tail, start);
  assert(start >= 0 && end > start && countOccurrences(source, tail) === 1, 'home-settings remote-read boundaries missing');
  const block = source.slice(start, end + tail.length);
  for (const requirement of [
    'if (!base) return json({ message: "The home settings API is not configured." }, 503);',
    'fetch(`${base}/settings/home`, {',
    'redirect: "error"',
    'AbortSignal.timeout(10000)',
    'if (!response.ok) throw new Error("Home settings request failed.");',
  ]) assert(block.includes(requirement), `home-settings read block changed (${requirement})`);
  const injected = [
    'try {',
    'const response = await getHome();',
    'if (!response.ok) return json({ message: "Home settings could not be loaded." }, response.status === 503 ? 503 : 502);',
    'const data: unknown = await response.json();',
  ].join('\n');
  return source.replace(imp, imp + '\nimport { getHome } from "@/lib/localBulk136Settings";')
    .replace(block, injected);
}

function main() {
  assert(existsSync(join(root, 'package.json')), 'run from Next.js project root');
  for (const path of files) assert(existsSync(join(root, path)), `missing ${path}`);
  assert(existsSync(join(root, 'src/lib/localBulk136Settings.ts')), 'native Settings helper missing');
  const session = read(files[1]);
  assert(session.includes('export function readAdminSession') && session.includes('createHmac') && session.includes('timingSafeEqual') && session.includes('si_admin_session'), 'adminSession.ts security contract changed');
  for (const p of files.slice(2)) {
    const source = read(p);
    assert(source.includes('adminSessionCookie') && source.includes('readAdminSession'), `${p}: admin guard missing`);
    assert(source.includes('export async function GET'), `${p}: admin GET missing`);
  }
  const homeHelper = read('src/lib/localBulk136Settings.ts');
  assert(/export async function getHome\s*\(/.test(homeHelper), 'native getHome() export missing');
  const original = new Map(modifiedPaths.map(p => [p, read(p)]));
  const updated = new Map([[files[0], prepareApi(original.get(files[0]))], [files[4], prepareHome(original.get(files[4]))]]);
  const changed = [...updated].filter(([p, data]) => data !== original.get(p));
  for (const [p, data] of changed) {
    const before = original.get(p); const eol = before.includes('\r\n') ? '\r\n' : '\n';
    updated.set(p, data.replace(/\r\n|\r|\n/g, eol));
  }
  const write = (p,s) => writeFileSync(join(root,p),s,'utf8');
  try {
    for (const [p] of changed) write(p, updated.get(p));
    const tests = spawnSync(process.execPath, ['--test', 'scripts/bulk210-contract.test.mjs'], { cwd:root, stdio:'inherit', env:process.env });
    if (tests.status !== 0) throw Error(`contract tests failed (status ${tests.status})`);
    const audit = spawnSync(process.execPath, ['scripts/bulk210-audit.mjs'], { cwd:root, stdio:'inherit', env:process.env });
    if (audit.status !== 0) throw Error(`audit failed (status ${audit.status})`);
    const parity = spawnSync(process.execPath, ['scripts/compare-bulk210-readonly.mjs'], { cwd:root, stdio:'inherit', env:process.env });
    if (parity.status !== 0) throw Error(`static read-wiring comparison failed (status ${parity.status})`);
    console.log(`BULK210: verified 10 files; updated ${changed.length} file(s): ${changed.map(([p])=>p).join(', ')||'none'}`);
    console.log('BULK210: other admin adapters remain under review; no blanket native rewrite attempted.');
  } catch(error) {
    for (const [p] of changed) write(p, original.get(p));
    console.error('BULK210: source modifications rolled back in memory.');
    throw error;
  }
}
main();
