/** BULK233: signed Admin GET acceptance; no POST, no response row bodies or credentials logged. */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const raw=process.env.BULK233_NEXT_URL??'http://127.0.0.1:3000';
let base;try{const u=new URL(raw);if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error();base=u.origin;}catch{throw Error('BULK233 needs loopback HTTP origin');}
const cookieRaw=String(process.env.BULK233_ADMIN_COOKIE??'').trim();
const cookieValue=cookieRaw.startsWith('si_admin_session=')?cookieRaw.slice(17):cookieRaw;
const signed=/^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/.test(cookieValue)&&cookieValue.length<=2048;
const headers=signed?{cookie:'si_admin_session='+cookieValue}:{};
const dateShift=n=>{const d=new Date();d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const cases=[
 {key:'sellers-grid-all',url:'/admin/member-data?kind=sellers&action=list&variant=all&page=1&limit=25',shape:'grid'},
 {key:'sellers-grid-inactive',url:'/admin/member-data?kind=sellers&action=list&variant=inactive&page=1&limit=25',shape:'grid'},
 {key:'seller-count',url:'/v2/api/sellers/count',shape:'count'},
 {key:'buyer-count',url:'/v2/api/buyers/count',shape:'count'},
 {key:'seller-chart-default',url:'/v2/api/sellers/chart?type=ALLACTIVE',shape:'series'},
 {key:'buyer-chart-default',url:'/v2/api/buyers/chart?type=ALLACTIVE',shape:'series'},
 {key:'seller-chart-30d',url:`/v2/api/sellers/chart?startDate=${dateShift(-30)}&endDate=${dateShift(0)}`,shape:'series'},
 {key:'buyer-chart-30d',url:`/v2/api/buyers/chart?startDate=${dateShift(-30)}&endDate=${dateShift(0)}`,shape:'series'},
];
const inventoryPath='migration/reports/bulk233-admin-full-api-inventory.json';
if(existsSync(inventoryPath)){try{
 const report=JSON.parse(readFileSync(inventoryPath,'utf8'));
 for(const url of report.staticLiveProbes??[]){if(cases.length>=35)break;
   if(typeof url!=='string'||!/^\/(admin\/|v2\/api\/)/.test(url)||/\{|\}|\.\.|%|password|token|email/i.test(url)||url.length>300)continue;
   if(/[?&](?:id|user_id|page)=/.test(url)&&!/(?:page=1)/.test(url))continue;
   if(!cases.some(c=>c.url===url))cases.push({key:'ui-source-'+cases.length,url,shape:'unknown'});
 }
}catch{}}
const results=[];let fail=0,skip=0,pass=0;
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
for(const c of cases){let status=0,check='NOT_RUN',reason='';
 try{const res=await fetch(base+c.url,{method:'GET',headers,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(25000)});status=res.status;
   if(!signed){if(status===401){check='PASS';pass++;}else{check='FAIL';fail++;reason='Expected anonymous 401';}}
   else if(status!==200){check='FAIL';fail++;reason='Unexpected HTTP '+status;}
   else{const body=await res.json();let ok;
    if(c.shape==='grid')ok=isObject(body)&&Array.isArray(body.data)&&Number.isSafeInteger(body.totalRecords)&&Number.isSafeInteger(body.filteredRecords)&&body.filteredRecords<=body.totalRecords;
    else if(c.shape==='count')ok=isObject(body)&&Number.isFinite(Number(body.total));
    else if(c.shape==='series')ok=Array.isArray(body)&&body.every(x=>isObject(x)&&typeof x.date==='string');
    else ok=Array.isArray(body)||isObject(body);
    if(ok){check='PASS';pass++;}else{check='FAIL';fail++;reason='Unexpected JSON shape';}
   }
 }catch(e){check='FAIL';fail++;reason=e instanceof Error&&e.name==='TimeoutError'?'Timeout or slow native query':'HTTP/JSON read error';}
 results.push({key:c.key,url:c.url,status,check,reason});
 console.log(`${check} ${c.key}: ${status||'ERR'}${reason?' ('+reason+')':''}`);
}
const report={mode:signed?'SIGNED_ADMIN':'ANONYMOUS',total:results.length,pass,fail,skip,results,
 certification:'NOT FULL ADMIN RUNTIME PARITY; additional dynamically-built URLs, details, modals, role scope and QA writes remain unverified'};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk233-admin-live-get.md',[
 `# BULK233 ${report.mode} Admin live GET checks`,'',`PASS=${pass} FAIL=${fail} SKIP=${skip} TOTAL=${results.length}`,'',
 ...results.map(r=>`- ${r.check} \`${r.key}\`: HTTP ${r.status||'ERR'}${r.reason?' — '+r.reason:''}`),'',report.certification,''].join('\n'));
console.log(`BULK233 ${report.mode}: PASS=${pass} FAIL=${fail} TOTAL=${results.length}; no writes, no PII logged.`);
if(fail)process.exitCode=1;