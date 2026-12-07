import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('./full-crud-audit.mjs',import.meta.url));
function tempFixture(){
 const root=mkdtempSync(join(tmpdir(),'si-crud-fixture-'));
 const put=(p,content)=>{const f=join(root,p);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,content);};
 put('package.json','{"private":true}');
 put('src/app/api/test/[id]/route.ts','export async function GET() {}\nexport const DELETE=()=>{};');
 put('src/app/api/test/categories/route.ts','export async function POST() {}\n');
 put('src/app/admin/product-write/route.ts','export const POST=handler;\nexport const PUT=handler;');
 put('src/components/admin/AdminSeoPages.tsx',`"use client";\nexport default function C(){return <><button disabled>Save</button><button>Other</button></>}`);
 put('src/components/admin/Foo.tsx',`"use client";\nexport async function go(){await fetch('/api/test/categories',{method:'POST'});await fetch('/api/unmatched/nope',{method:'PATCH'});await fetch('/admin/product-write',{method:'PUT'});await fetch('/api/test/categories',{method:'GET'});}`);
 return {root,put};
}
test('distinguishes static routes from dynamic ID routes and resolves methods',()=>{
 const {root}=tempFixture();try{
  const run=spawnSync(process.execPath,[cli,`--repo=${root}`,`--json=scripts/qa.json`],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  const report=JSON.parse(readFileSync(join(root,'scripts/qa.json'),'utf8'));
  assert.equal(report.summary.missingRouteCalls,1);
  assert.equal(report.summary.methodMismatches,1);
  assert.ok(report.findings.some(x=>x.path==='/api/unmatched/nope'&&x.kind==='NO_ROUTE'));
  assert.ok(report.findings.some(x=>x.path==='/api/test/categories'&&x.method==='GET'&&x.kind==='METHOD_MISMATCH'));
  assert.equal(report.summary.disabledFocusButtons,1);
  assert.ok(report.summary.writeRouteFiles>=3);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('static audit does not require an application server and never submits writes',()=>{
 const {root}=tempFixture();try{
  const run=spawnSync(process.execPath,[cli,`--repo=${root}`],{encoding:'utf8',env:{...process.env,SI_ADMIN_SESSION:'not_a_real_cookie'}});
  assert.equal(run.status,0,run.stderr);
  assert.match(run.stdout,/BULK257 SUMMARY:/);
  assert.doesNotMatch(run.stdout,/not_a_real_cookie/);
 }finally{rmSync(root,{recursive:true,force:true});}
});
