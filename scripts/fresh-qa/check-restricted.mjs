import fs from 'node:fs';
import path from 'node:path';
import {openSandbox} from './sandbox.mjs';
const root=process.cwd(),out=path.join(root,'qa-reports');
fs.mkdirSync(out,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
if(!path.isAbsolute(process.argv[2]??'')||!['defaults','isolated','uploads','deletes','integrations'].includes(process.argv[3]))
  throw Error('Usage: node scripts/fresh-qa/check-restricted.mjs <absolute MariaDB bin directory> defaults|isolated|uploads|deletes|integrations');
const defaults=process.argv[3]==='defaults';
const uploads=process.argv[3]==='uploads';
const deletes=process.argv[3]==='deletes';
const integrations=process.argv[3]==='integrations';
const report={started:new Date().toISOString(),profile:integrations?'isolated integrations':deletes?'isolated permanent deletes':uploads?'isolated uploads':defaults?'standard restrictions':'isolated opt-ins',rows:[],cleanup:false};
const target=path.join(out,'restricted-'+report.started.replace(/[:.]/g,'-')+'.json');
const save=()=>fs.writeFileSync(target,JSON.stringify(report,null,2));
const controller=new AbortController();
process.on('SIGINT',()=>controller.abort());
let s,instance;
try {
  const {privateMaria}=await import('./private-mariadb.mjs');
  instance=await privateMaria(root,out,process.argv[2]);
  report.schemaTables=instance.tables;
  const privateDb=instance.config;
  if(privateDb.DB_HOST!=='127.0.0.1'||!/^qa_metadata_[a-f0-9]{12}$/.test(privateDb.DB_NAME))throw Error('Private DB configuration mismatch');
  s=await openSandbox(root,'api',line=>{if(!line.startsWith('QA app:'))console.log(line)},controller.signal,{restrictedChecks:!defaults,privateDb,uploadChecks:uploads||deletes,deleteChecks:deletes,integrationChecks:integrations});
  const {check}=await import(integrations?'./restricted-integrations.mjs':deletes?'./restricted-deletes.mjs':uploads?'./restricted-uploads.mjs':defaults?'./restricted-defaults.mjs':'./restricted-workflows.mjs');
  await check(s,entry=>{report.rows.push(entry);save();console.log(entry.key,entry.status,entry.detail)},report,controller.signal);
  if(report.rows.length!==(integrations?10:deletes?12:uploads?6:defaults?34:8)||new Set(report.rows.map(r=>r.key)).size!==report.rows.length)throw Error('Incomplete restricted API inventory');
  if(report.rows.some(r=>r.status==='FAIL'))process.exitCode=1;
} catch(e){report.error=e.message||e.code;console.error(e.message);process.exitCode=1;}
finally{
  if(s)try{await s.cleanup();report.cleanup=true}catch(e){report.cleanupError=e.message;process.exitCode=1}
  if(instance)try{await instance.close();report.privateCleanup=true}catch(e){report.privateCleanup=false;report.cleanupError=e.message;process.exitCode=1}
  report.finished=new Date().toISOString();save();console.log(target,'cleanup',report.cleanup);
}
