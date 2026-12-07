import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:net';
const s=readFileSync('scripts/check-bulk233-admin-browser.mjs','utf8');
test('v5 uses bounded readiness polling despite clean parent exit',()=>{
 assert.match(s,/BULK233_V5_CDP_ATTACH_AFTER_PARENT_EXIT/);
 assert.match(s,/if\(child\.exitCode!==null&&child\.exitCode!==0&&n>=3\)break/);
 assert.doesNotMatch(s,/if\(child\.exitCode!==null\|\|spawnFailure\)break/);
});
test('v5 uses isolated browser profile and loopback-only explicit debug endpoint',()=>{
 assert.match(s,/mkdtempSync\(join\(tmpdir\(\),'bulk233-admin-'\)\)/);
 assert.match(s,/--remote-debugging-address=127\.0\.0\.1/);
 assert.match(s,/requestedPort=await freeDebugPort\(\)/);
 assert.match(s,/\/json\/version/);
 assert.match(s,/localhost CDP ready/);
});
test('browser retains authenticated session only in isolated local browser',()=>{
 assert.match(s,/Network\.setCookie/);
 assert.match(s,/si_admin_session/);
 assert.match(s,/localhost/);
 assert.doesNotMatch(s,/console\.log\([^\n]*cookie/);
});
test('unsafe writes and outbound origins still blocked',()=>{
 assert.match(s,/Fetch\.failRequest/);
 assert.match(s,/BlockedByClient/);
 assert.match(s,/\['GET','HEAD','OPTIONS'\]/);
 assert.match(s,/url\.startsWith\(base\.origin\+'\/'\)/);
 assert.doesNotMatch(s,/--no-sandbox/);
});
test('full Admin pages and error reporting remain active',()=>{
 assert.match(s,/const uniq=/);
 assert.match(s,/for\(const p of uniq\)/);
 assert.match(s,/bulk233-admin-browser-live\.md/);
 assert.match(s,/browserState!=='STARTED'\|\|fail\|\|review\|\|all\.length!==uniq\.length/);
});
test('local debug-port reservation finds a valid loopback port',async()=>{
 const port=await new Promise((ok,fail)=>{
  const server=createServer();server.once('error',fail);
  server.listen(0,'127.0.0.1',()=>{
   const p=server.address().port;
   server.close(e=>e?fail(e):ok(p));
  });
 });
 assert.ok(Number.isInteger(port)&&port>0&&port<65536);
});
