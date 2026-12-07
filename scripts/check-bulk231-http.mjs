/** BULK231 safe 5 GET probes. Read-only, no credentials, no Express, no writes. */
import {writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const base=(process.env.BULK231_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const checks=[
 {name:'categories',path:'/v2/api/categories/category-item?is_delete=0&status=1&is_home=0&limit=50',type:'categories'},
 {name:'seller companies',path:'/v2/api/products/companies?status=1&is_seller=1',type:'companies'},
 {name:'buyer companies',path:'/v2/api/products/companies?status=1&is_seller=0',type:'companies'},
 {name:'trading companies',path:'/v2/api/products/companies?status=1&is_trading=1',type:'companies'},
 {name:'bridge default-deny',path:'/v2/api/__bulk225_unregistered_safe_probe__',type:'denied'}
];
const results=[];
for(const check of checks){
 try{
  const r=await fetch(base+check.path,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
  const txt=await r.text();let body=null;try{body=JSON.parse(txt)}catch{}
  if(check.type==='denied'){
   if(r.status!==404||r.headers.get('x-sourceindia-legacy-bridge')!=='disabled')throw Error(`expected 404 disabled bridge marker, got ${r.status}`);
   results.push({name:check.name,path:check.path,status:'PASS',httpStatus:r.status,detail:'disabled header verified'});
  }else{
   if(r.status!==200)throw Error(`expected 200, got ${r.status}: ${txt.slice(0,150)}`);
   if(check.type==='categories'){
    if(!Array.isArray(body)||body.some(x=>!x||typeof x!=='object'))throw Error('expected categories JSON array');
    results.push({name:check.name,path:check.path,status:'PASS',httpStatus:r.status,detail:`categories=${body.length}`});
   }else{
    if(!body||typeof body!=='object'||!Array.isArray(body.companies)||!Number.isSafeInteger(body.total)||body.total<0||body.companies.length>body.total)throw Error('expected {total: nonnegative integer, companies: array}');
    results.push({name:check.name,path:check.path,status:'PASS',httpStatus:r.status,detail:`total=${body.total}; page=${body.companies.length}`});
   }
  }
  console.log(`PASS ${check.name}: ${results.at(-1).httpStatus} ${results.at(-1).detail}`);
 }catch(e){const detail=e?.message||String(e);results.push({name:check.name,path:check.path,status:'FAIL',detail});console.error(`FAIL ${check.name}: ${detail}`)}
}
const passed=results.filter(r=>r.status==='PASS').length,failed=results.length-passed;
const summary={time:new Date().toISOString(),origin:base,passed,failed,total:results.length,authenticatedParityVerified:false,browserAcceptanceVerified:false,results};
const json='migration/reports/bulk231-live-reads.json',md='migration/reports/bulk231-live-reads.md';
mkdirSync(dirname(json),{recursive:true});writeFileSync(json,JSON.stringify(summary,null,2)+'\n');
writeFileSync(md,['# BULK231 — public baseline and bridge-off HTTP','',`- Results: PASS=${passed}, FAIL=${failed}, TOTAL=${results.length}`,
 '- Requests: safe anonymous GET only; no account credentials, writes or Express','- Browser rendering, authenticated data, uploads and QA writes: NOT VERIFIED','',
 ...results.map(r=>`- ${r.status} \`GET ${r.path}\`: ${r.detail}`)].join('\n')+'\n');
console.log(`BULK231 LIVE GET: PASS=${passed} FAIL=${failed} TOTAL=${results.length}; full native parity NOT CERTIFIED`);
if(failed)process.exitCode=1;
