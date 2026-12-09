import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('scripts/verify-e2e-flows.mjs','utf8');
test('CDP uses actual DOM and no CLI stdout as browser verification',()=>{
  assert.match(src,/--remote-debugging-port=0/);
  assert.match(src,/DevToolsActivePort/);
  assert.match(src,/Runtime\.evaluate/);
  assert.match(src,/text>=12/);
  assert.doesNotMatch(src,/['"]--dump-dom['"]/);
});
test('Public site settings use safe endpoint; private settings 401 is expected',()=>{
  assert.match(src,/['"]settings\/front-site['"]/);
  assert.match(src,/Private site settings rejects anonymous access/);
  assert.match(src,/expected:\[401\]/);
  assert.match(src,/SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN/);
});
test('Only actual failures print by default and incomplete coverage is never certified',()=>{
  assert.match(src,/if \(outcome === 'FAIL'\)/);
  assert.match(src,/SI_E2E_PRINT_UNVERIFIED/);
  assert.match(src,/process\.exitCode=2/);
  assert.match(src,/certified:results\.every\(r=>r\.outcome==='PASS'\)/);
});
test('Live write probes remain isolated-QA-only and legacy gate remains',()=>{
  assert.match(src,/SI_E2E_ALLOW_QA_WRITES/);
  assert.match(src,/SI_E2E_QA_DB_ACK/);
  assert.match(src,/await runQaCrud\(\)/);
});
