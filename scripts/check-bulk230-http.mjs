/** BULK230 safe public GET-only native/API shape and HTML checks. */
import {PAGES,BRIDGE_PROBE,parseApi} from './bulk230-utils.mjs';
const base=(process.env.BULK230_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
let pass=0,fail=0;const native={};
async function get(path,accept='application/json'){
 const res=await fetch(base+path,{method:'GET',headers:{Accept:accept},signal:AbortSignal.timeout(15000)});
 return res;
}
for(const p of PAGES){
 try{
  const page=await get(p.path,'text/html');
  const html=await page.text();
  if(page.status!==200||!(/<html/i).test(html))throw Error(`Page returned HTTP ${page.status}, not HTML`);
  console.log(`PASS PAGE ${p.path}: 200 HTML`);pass++;
  const api=await get(p.api);
  const body=await api.json().catch(()=>null);
  if(api.status!==200)throw Error(`Native ${p.api} HTTP ${api.status}: ${JSON.stringify(body)?.slice(0,100)}`);
  native[p.kind]=parseApi(p.kind,body);
  console.log(`PASS NATIVE ${p.kind}: 200 total=${native[p.kind].total}`);pass++;
 }catch(e){fail++;console.error(`FAIL ${p.path}: ${e.message}`)}
}
try{
 const r=await get(BRIDGE_PROBE);
 if(r.status!==404||r.headers.get('x-sourceindia-legacy-bridge')!=='disabled')throw Error(`Catch-all not default-deny: HTTP ${r.status}`);
 console.log('PASS BRIDGE-OFF: 404 disabled');pass++;
}catch(e){fail++;console.error(`FAIL BRIDGE-OFF: ${e.message}`)}
console.log(`BULK230 HTTP: PASS=${pass} FAIL=${fail} TOTAL=${pass+fail}; public GET only; no user credentials, writes or Express`);
if(fail)process.exitCode=1;