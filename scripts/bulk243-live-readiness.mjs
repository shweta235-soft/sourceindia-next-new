// BULK243 live preflight: reads only, no DB writes, no email sends, and no credentials in reports.
// For an actual E2E acceptance test, use a disposable database and captured-mail server separately.
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

export const requiredTables = Object.freeze(['users','admins','company_info','enquiries','open_enquriys','products','email_verifies','password_resets','emails','site_settings']);
export function isLoopbackHost(host) { return ['localhost','127.0.0.1','[::1]','::1'].includes(String(host||'').toLowerCase()); }
export function isValidLoopbackOrigin(input) {
 try {
  const u = new URL(input);
  return ['http:','https:'].includes(u.protocol) && isLoopbackHost(u.hostname) && !u.username && !u.password && u.pathname==='/' && !u.search && !u.hash;
 } catch { return false; }
}
export function evaluateEnv(e) {
 const flag = e.SOURCEINDIA_ENABLE_PRODUCTION_WRITES==='true';
 const dbSet = !!(e.DB_HOST && e.DB_USER && e.DB_NAME && e.DB_PASSWORD);
 const smtpHost=(e.SOURCEINDIA_SMTP_HOST||'').trim();
 const smtpPort=Number(e.SOURCEINDIA_SMTP_PORT||0);
 const smtpConfigured=!!(smtpHost && Number.isInteger(smtpPort) && smtpPort>0 && smtpPort<=65535 &&
  /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e.SOURCEINDIA_SMTP_FROM||'') &&
  (isLoopbackHost(smtpHost) || (e.SOURCEINDIA_SMTP_USER && e.SOURCEINDIA_SMTP_PASSWORD && [465,587].includes(smtpPort))));
 const uploadConfigured=!!e.SOURCEINDIA_UPLOAD_ROOT;
 return {flag,dbSet,smtpConfigured,uploadConfigured};
}

const probes=[
 ['sellers/count',401],['sellers/server-side?page=1&limit=2',401],
 ['buyers/count',401],['buyers/server-side?page=1&limit=2',401],
 ['signup/server-side?page=1&limit=2',401],['enquiries/count',200],
 ['enquiries/server-side?page=1&limit=2',200],['enquiries/filtered',200],
 ['enquiries/chart',200],['open_enquiries/count',200],
 ['open_enquiries/server-side?page=1&limit=2',200],['products/count',200],
];
const print=(label,status,detail='')=>console.log(`${status.padEnd(7)} ${label}${detail?' — '+detail:''}`);
const maskError=(e)=>String(e?.code||e?.name||'UNAVAILABLE').replace(/[^A-Za-z_0-9-]/g,'').slice(0,80);
async function run(){
 const cwd=process.cwd();
 const report={run:'BULK243 read-only preflight',time:new Date().toISOString(),checks:[],releaseReady:false,actualWriteFlowsVerified:false};
 const add=(name,status,details)=>{report.checks.push({name,status,details});print(name,status,details)};
 try{const {loadEnvConfig}=await import('@next/env');loadEnvConfig(cwd,true);}catch(e){add('Next.js environment','FAIL','@next/env not loadable: '+maskError(e));}
 const e=process.env;
 const flags=evaluateEnv(e);
 add('Production write opt-in',flags.flag?'PASS':'BLOCKED',flags.flag?'explicitly enabled':'SOURCEINDIA_ENABLE_PRODUCTION_WRITES not true');
 add('Database env presence',flags.dbSet?'PASS':'BLOCKED',flags.dbSet?'required keys present (values hidden)':'DB_HOST, DB_USER, DB_NAME and DB_PASSWORD required');
 add('SMTP env presence',flags.smtpConfigured?'PASS':'BLOCKED',flags.smtpConfigured?'SMTP config shape valid (credentials hidden)':'SOURCEINDIA_SMTP_HOST/PORT/FROM and remote auth required');
 add('Upload root',flags.uploadConfigured?'PASS':'INFO',flags.uploadConfigured?'configured':'not configured; upload-dependent operations may fail');
 if(flags.dbSet){
  let conn;
  try{
   const mysql=await import('mysql2/promise');
   conn=await mysql.createConnection({host:e.DB_HOST,user:e.DB_USER,password:e.DB_PASSWORD,database:e.DB_NAME,port:Number(e.DB_PORT||3306),connectTimeout:5000,multipleStatements:false});
   const [rows]=await conn.execute('SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()');
   const names=new Set(rows.map(r=>String(r.TABLE_NAME||r.table_name)));
   const missing=requiredTables.filter(t=>!names.has(t));
   add('MariaDB connection', 'PASS','connected, no mutation');
   add('Required table schema',missing.length?'FAIL':'PASS',missing.length?'missing: '+missing.join(', '):`${requiredTables.length}/${requiredTables.length} tables found`);
   const [columns]=await conn.execute("SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users'");
   const cols=new Set(columns.map(r=>String(r.COLUMN_NAME||r.column_name)));
   add('Users schema compatibility',['user_id','email','password','is_seller'].every(x=>cols.has(x))?'PASS':'FAIL', 'users core columns checked');
  }catch(err){add('MariaDB connection','FAIL',maskError(err));}
  finally{if(conn){try{await conn.end()}catch{}}}
 } else {add('MariaDB connection','BLOCKED','not attempted without DB config')}
 if(flags.flag && flags.smtpConfigured){
  let transport;
  try{
   const nodemailer=(await import('nodemailer')).default;
   const port=Number(e.SOURCEINDIA_SMTP_PORT);
   transport=nodemailer.createTransport({host:e.SOURCEINDIA_SMTP_HOST,port,secure:port===465,requireTLS:!isLoopbackHost(e.SOURCEINDIA_SMTP_HOST)&&port!==465,
    auth:e.SOURCEINDIA_SMTP_USER?{user:e.SOURCEINDIA_SMTP_USER,pass:e.SOURCEINDIA_SMTP_PASSWORD}:undefined,
    connectionTimeout:5000,greetingTimeout:5000,socketTimeout:7000});
   await transport.verify();add('SMTP transport handshake','PASS','connection/auth verified; no mail sent');
  }catch(err){add('SMTP transport handshake','FAIL',maskError(err));}
  finally{if(transport)transport.close();}
 } else add('SMTP transport handshake','BLOCKED','requires write opt-in and valid SMTP config; no mail sent');
 const base=e.BULK243_NEXT_URL||'http://127.0.0.1:3000';
 if(!isValidLoopbackOrigin(base))add('Local Next.js GET API','FAIL','BULK243_NEXT_URL must be a plain loopback origin');
 else {
  let pass=0,failed=0,unreachable=false;
  for(const [p,expected] of probes){
   if(unreachable)break;
   try{
    const resp=await fetch(new URL('/v2/api/'+p,base),{method:'GET',headers:{accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(7000),cache:'no-store'});
    if(resp.status===expected)pass++;else failed++;
   }catch(err){unreachable=true;add('Local Next.js GET API','BLOCKED','loopback server unavailable: '+maskError(err));}
  }
  if(!unreachable)add('Local Next.js GET API',failed?'FAIL':'PASS',`${pass}/${probes.length} expected statuses; ${failed} mismatch(es)`);
 }
 report.releaseReady=flags.flag&&flags.dbSet&&flags.smtpConfigured&&report.checks.every(x=>x.status!=='FAIL'&&x.status!=='BLOCKED');
 const path=resolve(cwd,'migration','reports','bulk243-live-readiness.json');
 try{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(report,null,2)+'\n','utf8');console.log('Report: migration/reports/bulk243-live-readiness.json');}
 catch(err){print('Report file','WARN',maskError(err));}
 console.log(`BULK243 PREFLIGHT: ${report.releaseReady?'READY FOR CONTROLLED E2E':'NOT READY FOR FULL E2E'}; no database writes, no outgoing emails.`);
 console.log('This preflight does NOT certify registration/OTP/CRUD end-to-end functionality.');
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))await run();