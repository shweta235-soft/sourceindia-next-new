/** BULK149: read-only, privacy-conscious Express-vs-Next grid response diagnostics.
 * Run from the SourceIndia Next.js project root. Does not write to DB or project files.
 * Never invokes the state-changing track-open endpoint.
 */
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';

if (!existsSync('legacy/sourceindia-express/compat-app.cjs')) {
  console.error('Run this script from E:\\nextjs\\sourceindia-next-new.');
  process.exit(1);
}
if (existsSync('.env.local')) {
  try { process.loadEnvFile('.env.local'); }
  catch { console.error('Cannot load project .env.local'); process.exit(1); }
}
const legacyPath=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;
try { app=createRequire(legacyPath)(legacyPath); }
catch { console.error('Legacy Express compatibility app could not load.'); process.exit(1); }
const server=createServer(app);
await new Promise((yes,no)=>{ server.once('error',no); server.listen(0,'127.0.0.1',yes); });
const path='/v2/api/seller_mail_histories/server-side?page=1&limit=10&sortBy=id&sort=DESC';
const oldBase=`http://127.0.0.1:${server.address().port}`;
const nextBase=process.env.BULK149_URL||'http://localhost:3000';
const fetchJson=async (base)=>{
  const response=await fetch(base+path,{signal:AbortSignal.timeout(45000)});
  return {status:response.status,body:await response.json()};
};
const isObject=(v)=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const secretHint=/(?:password|token|secret|authorization|cookie|email|phone|ip_address|user_agent|html|message)/i;
const safeValue=(v,path)=>{
  const name=path.split('.').pop()||'';
  if (v===undefined) return '<missing>';
  if (v===null) return 'null';
  if (typeof v==='number'||typeof v==='boolean') return JSON.stringify(v);
  if (Array.isArray(v)) return `array[length=${v.length}]`;
  if (isObject(v)) return `object[keys=${Object.keys(v).join(',')}]`;
  if (typeof v==='string') {
    if (secretHint.test(path)) return `<redacted string len=${v.length}>`;
    if (/^(created_at|updated_at|mail_send_time|opened_at)$/.test(name) && /^\d{4}-\d\d-\d\d/.test(v)) return JSON.stringify(v.slice(0,40));
    if (/^(status|mail_master_type)$/.test(name)&&v.length<=24) return JSON.stringify(v);
    return `<redacted string len=${v.length}>`;
  }
  return `<${typeof v}>`;
};
const diffs=[];
const add=(path,a,b)=>{
  if(diffs.length<35) diffs.push({path,old:safeValue(a,path),next:safeValue(b,path)});
};
function compare(a,b,path='response'){
  if(isDeepStrictEqual(a,b))return;
  if(diffs.length>=35)return;
  if(Array.isArray(a)&&Array.isArray(b)){
    if(a.length!==b.length)add(path+'.length',a.length,b.length);
    for(let i=0;i<Math.min(a.length,b.length,12);i++)compare(a[i],b[i],`${path}[${i}]`);
    return;
  }
  if(isObject(a)&&isObject(b)){
    for(const key of [...new Set([...Object.keys(a),...Object.keys(b)])].sort()){
      compare(a[key],b[key],`${path}.${key}`);
    }
    return;
  }
  add(path,a,b);
}
try {
  const [old,next]=await Promise.all([fetchJson(oldBase),fetchJson(nextBase)]);
  console.log('BULK149 READ-ONLY GRID DIAGNOSTIC');
  console.log(`Express status=${old.status} Next status=${next.status}`);
  console.log(`Express rows=${Array.isArray(old.body?.data)?old.body.data.length:'not-array'} Next rows=${Array.isArray(next.body?.data)?next.body.data.length:'not-array'}`);
  if(Array.isArray(old.body?.data)&&Array.isArray(next.body?.data)){
    console.log('Express row IDs:',JSON.stringify(old.body.data.map(x=>x.id)));
    console.log('Next row IDs:   ',JSON.stringify(next.body.data.map(x=>x.id)));
  }
  compare(old.body,next.body);
  if(old.status!==next.status)add('http.status',old.status,next.status);
  if(diffs.length===0){console.log('MATCH: Response status and JSON identical.');}
  else {
    for(const item of diffs)console.log('DIFF',item.path,'Express='+item.old,'Next='+item.next);
    console.log(`DIAGNOSTIC: ${diffs.length} differences shown (max 35). No write APIs called.`);
  }
} catch(e){console.error('DIAGNOSTIC ERROR:',e.cause?.code||e.code||e.name||'network error');process.exitCode=1;}
finally {await new Promise(done=>server.close(done));}
