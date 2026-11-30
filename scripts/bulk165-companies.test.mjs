import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const src=readFileSync('src/app/v2/api/companies/all/route.ts','utf8');
const installer=readFileSync('apply-bulk165-companies.ps1','utf8');
test('native GET export and original Express fields',()=>{
  assert.match(src,/export async function GET\(/);
  assert.match(src,/company_id AS id, organization_name, organization_slug FROM company_info/);
  assert.match(src,/Response\.json\(rows\.map/);
});
test('no write methods, no SQL writes or filtering',()=>{
  assert.doesNotMatch(src,/export (?:async function|const) (?:POST|PUT|PATCH|DELETE)\b/);
  assert.doesNotMatch(src,/\b(?:INSERT|UPDATE|DELETE|REPLACE|TRUNCATE|ALTER)\s+(?:INTO|FROM|TABLE|company_info)/i);
  assert.doesNotMatch(src,/FROM company_info\s+(?:WHERE|ORDER BY|LIMIT)/i);
});
test('database failures fail closed and cache is disabled',()=>{
  assert.match(src,/localAccountDatabase\(\)/);
  assert.match(src,/status:503/);
  assert.match(src,/status:500/);
  assert.match(src,/no-store/);
});
test('installer only targets Companies module and scripts',()=>{
  for(const p of ['src/app/v2/api/companies/all/route.ts','scripts/bulk165-companies.test.mjs','scripts/check-bulk165-companies-http.mjs','scripts/compare-bulk165-companies.mjs']) assert.ok(installer.includes(p));
  assert.match(installer,/Refusing to overwrite/);
  assert.doesNotMatch(installer,/src\/app\/v2\/api\/(?:home_banners|tickets|keywords|item_category|item_sub_category)\//);
});
test('HTTP and parity scripts are present',()=>{
  assert.ok(existsSync('scripts/check-bulk165-companies-http.mjs'));
  assert.ok(existsSync('scripts/compare-bulk165-companies.mjs'));
});
