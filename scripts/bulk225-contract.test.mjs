import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read = p => readFileSync(p,'utf8');
const catchAll=read('src/app/v2/api/[...legacy]/route.ts');
const bridge=read('src/lib/localLegacyExpressBridge.ts');
const ticket=read('src/lib/localBulk121TicketWriteBridge.ts');
test('all 7 catch-all verbs run defaultDeny, not direct Express',()=>{
 for(const verb of ['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE']) assert.match(catchAll,new RegExp('export\\s+const\\s+'+verb+'\\s*=\\s*defaultDeny'));
 assert.match(catchAll,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED\s*!==\s*'1'/);
 assert.match(catchAll,/X-SourceIndia-Legacy-Bridge/);
});
test('catch-all returns 404 before delegating without explicit opt-in',()=>{
 const f=catchAll.indexOf('const defaultDeny');const gate=catchAll.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED',f);const deny=catchAll.indexOf('status: 404',gate);const forward=catchAll.indexOf('return legacyExpressBridgeRequest(request)',gate);
 assert.ok(f>=0&&gate>f&&deny>gate&&forward>deny);
});
test('underlying bridge direct imports are also disabled by default',()=>{
 const f=bridge.indexOf('export async function legacyExpressBridgeRequest');const gate=bridge.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED',f);const serve=bridge.indexOf('await internalServerUrl()',f);
 assert.ok(f>=0&&gate>f&&serve>gate);
 assert.match(bridge,/safeJson\('Legacy compatibility is disabled by default\.', 404\)/);
});
test('legacy production/read/write/side-effect guards remain independent',()=>{
 for(const name of ['SOURCEINDIA_LEGACY_COMPAT_PRODUCTION','SOURCEINDIA_LEGACY_COMPAT_WRITES','SOURCEINDIA_LEGACY_COMPAT_SIDE_EFFECTFUL_GET'])assert.ok(bridge.includes(name));
 assert.ok(bridge.includes('isKnownSideEffectfulGet'));
});
test('ticket writes preserve isolated QA + production deny and master opt-in',()=>{
 for(const name of ['SOURCEINDIA_LEGACY_BRIDGE_ENABLED','SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED','SOURCEINDIA_LEGACY_COMPAT_WRITES'])assert.ok(ticket.includes(name));
 assert.match(ticket,/NODE_ENV\s*===\s*['"]production['"]/);
 const gate=ticket.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED');const forward=ticket.indexOf('return legacyExpressBridgeRequest(request)');assert.ok(gate>=0&&forward>gate);
});
test('native BULK222/BULK224 routes remain present, unmodified by gate',()=>{
 for(const file of ['src/app/api/account/session/route.ts','src/app/admin/user-history-data/route.ts'])assert.ok(existsSync(file));
});
test('no extra script unconditionally enables legacy',()=>{
 for(const code of [catchAll,bridge,ticket])assert.ok(!/process\.env\.SOURCEINDIA_LEGACY_BRIDGE_ENABLED\s*=\s*['"]1/.test(code));
});
