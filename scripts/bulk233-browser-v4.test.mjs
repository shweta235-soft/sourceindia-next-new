import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('scripts/check-bulk233-admin-browser.mjs','utf8');
test('launcher retries installed browsers and headless modes without sandbox bypass',()=>{
 assert.match(source,/browserCandidates=\(\)=>/);
 assert.match(source,/for\(const binary of candidates\)/);
 assert.match(source,/for\(const mode of \['--headless=new','--headless'\]\)/);
 assert.doesNotMatch(source,/['"]--no-sandbox['"]/);
});
test('launcher waits for a valid CDP port and handles startup failure',()=>{
 assert.match(source,/DevToolsActivePort/);
 assert.match(source,/Number\.isInteger\(p\)/);
 assert.match(source,/spawnFailure/);
 assert.match(source,/Edge\/Chrome headless launch failed/);
});
test('browser audits all static admin pages with signed cookie, not only dashboard',()=>{
 assert.match(source,/src\/app\/admin/);
 assert.match(source,/const uniq=/);
 assert.match(source,/for\(const p of uniq\)/);
 assert.match(source,/Network\.setCookie/);
});
test('fail closed on unsafe browser requests and external navigation',()=>{
 assert.match(source,/Fetch\.failRequest/);
 assert.match(source,/BlockedByClient/);
 assert.match(source,/\['GET','HEAD','OPTIONS'\]/);
 assert.match(source,/x\.origin!==base\.origin/);
});
test('report honors failures and never treats zero visits as PASS',()=>{
 assert.match(source,/bulk233-admin-browser-live\.json/);
 assert.match(source,/browserState!=='STARTED'\|\|fail\|\|review\|\|all\.length!==uniq\.length/);
 assert.match(source,/VISITED=\$\{all\.length\}/);
});
test('report does not include cookie value or API response bodies',()=>{
 assert.doesNotMatch(source,/JSON\.stringify\(cookie\)/);
 assert.doesNotMatch(source,/Network\.getResponseBody/);
 assert.match(source,/\bREDACTED\b/);
});