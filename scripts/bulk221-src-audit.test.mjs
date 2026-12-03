import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const target=fileURLToPath(new URL('./audit-bulk221-full-src.mjs', import.meta.url));
const withFixture=async(files,fn)=>{const base=await mkdtemp(join(tmpdir(),'si-bulk221-audit-'));try{for(const [rel,content] of Object.entries(files)){const p=join(base,rel);await mkdir(dirname(p),{recursive:true});await writeFile(p,content);}return await fn(base);}finally{await rm(base,{recursive:true,force:true});}};
const run=base=>{const result=spawnSync(process.execPath,[target,base],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout;};
test('scans Public/Admin/shared sources and exact file:line refs',async()=>{
 await withFixture({
  'src/app/page.tsx':'export default function Page(){return <main>OK</main>;}\n',
  'src/app/admin/user-history-data/route.ts':'const base = process.env.NEXT_PUBLIC_API_BASE_URL;\nfetch(`${base}/signup/server-side`);\n',
  'src/lib/api.ts':'const legacyBase=process.env.NEXT_PUBLIC_API_BASE_URL;\n',
  'src/lib/localLegacyExpressBridge.ts':'export function go(req){ return legacyExpressBridgeRequest(req) }\n',
  'src/lib/asset.ts':'const img = process.env.NEXT_PUBLIC_API_BASE_URL;\n',
  'src/app/v2/api/[...path]/route.ts':'import {legacyExpressBridgeRequest} from "@/lib/localLegacyExpressBridge";\n',
 },async base=>{const log=run(base);assert.match(log,/SOURCE SCAN/);const data=JSON.parse(await readFile(join(base,'migration/reports/bulk221-full-src-audit.json'),'utf8'));
  assert.ok(data.findings.some(x=>x.file==='src/app/admin/user-history-data/route.ts'&&x.line===1));
  assert.ok(data.findings.some(x=>x.kind==='BRIDGE_CALL'));
  assert.ok(data.findings.some(x=>x.file==='src/lib/asset.ts'&&x.severity==='MEDIA_REVIEW'));
  assert.ok(!data.findings.some(x=>x.file==='src/app/page.tsx'));
  assert.equal(data.summary.bulk222_ready_for_default_disable,false);
  assert.equal(data.bulk221_history_cases.length,10);
 });
});
test('does not report full-line comments or fabricate completed parity',async()=>{
 await withFixture({
  'src/lib/a.ts':'// process.env.NEXT_PUBLIC_API_BASE_URL\n/* legacyExpressBridgeRequest(req) */\nexport const x = "/v2/api/users";\n',
  'src/lib/localBulk182Users.ts':'const allowedSort={id:"u.user_id"};\n',
  'legacy/sourceindia-express/controllers/usersController.js':'exports.getAllUsersHistoriesServerSide=async()=>{const sortBy="id";};\n'
 },async base=>{run(base);const data=JSON.parse(await readFile(join(base,'migration/reports/bulk221-full-src-audit.json'),'utf8'));
  assert.equal(data.findings.length,0);
  assert.equal(data.user_history_evidence.native_users_mentions_mail_type,false);
  assert.equal(data.user_history_evidence.legacy_history_mentions_mail_type,false);
  assert.equal(data.summary.bulk222_ready_for_default_disable,false);
 });
});
test('flags rollback, axios, and remote literal candidates',async()=>{
 await withFixture({'src/lib/remote.ts':'if(process.env.SOURCEINDIA_BULK220_LEGACY_READS === "1"){}\nconst a=axios.create({baseURL:"http://localhost:5000/v2/api"});\n'},async base=>{
  run(base);const out=JSON.parse(await readFile(join(base,'migration/reports/bulk221-full-src-audit.json'),'utf8'));
  for(const k of ['LEGACY_FALLBACK_FLAG','AXIOS_BASE','API_LITERAL'])assert.ok(out.findings.some(x=>x.kind===k),k);
 });
});
