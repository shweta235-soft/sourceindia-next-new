import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync('scripts/verify-e2e-flows.mjs','utf8');
test('Browser fallback loops through installed binaries and headless flags',()=>{
  assert.match(s,/for \(const binary of installed\)/);
  assert.match(s,/--headless=new/);
  assert.match(s,/DevToolsActivePort/);
  assert.match(s,/diagnostics\.push/);
});
test('CDP startup failures are unverified not page failures',()=>{
  assert.match(s,/Browser CDP unavailable/);
  assert.match(s,/result\('Chrome\/Edge DOM smoke','UNVERIFIED'/);
  assert.match(s,/Runtime\.evaluate/);
});
test('Auth sessions are optional but unverified and QA writes remain gated',()=>{
  assert.match(s,/SI_E2E_BUYER_TOKEN/);
  assert.match(s,/SI_E2E_SELLER_TOKEN/);
  assert.match(s,/SI_E2E_ADMIN_COOKIE/);
  assert.match(s,/SI_E2E_QA_DB_ACK/);
  assert.match(s,/SI_E2E_ALLOW_QA_WRITES/);
});
test('Preserve public and private settings expectations and explicit exit status',()=>{
  assert.match(s,/settings\/front-site/);
  assert.match(s,/expected:\[401\]/);
  assert.match(s,/process\.exitCode=2/);
  assert.match(s,/certified:results\.every\(r=>r\.outcome==='PASS'\)/);
});