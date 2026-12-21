import {openSandbox} from '../fresh-qa/sandbox.mjs';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';

const root=process.cwd();
const mode=process.argv[2]||'frontend';
if(!['frontend','admin','seller','buyer','accounts','all','failed','focused','benchmark'].includes(mode)) throw Error('Invalid QA mode');
const report=path.join(root,'qa-reports','independent');
fs.mkdirSync(report,{recursive:true});
const state={startedAt:new Date().toISOString(),mode,status:'BLOCKED',cleanup:false,error:null,sandbox:{isolated:false},workers:Number(process.env.SI_QA_WORKERS||2),dependencyCache:{status:'disabled; verified per-run physical copy',hit:false},timings:{}};

function discoverSpecs(){
 const specs=[];
 const base=path.join(root,'e2e','independent');
 const discover=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())discover(file);else if(/\.spec\.(?:[cm]?[jt]sx?)$/.test(entry.name))specs.push(path.relative(base,file));}};
 discover(base);
 if(!specs.length)throw Error('No Independent QA spec files found');
 return specs.sort();
}
function latestFailedTitles(){
 const resultsPath=path.join(report,'results.json');
 if(!fs.existsSync(resultsPath))throw Error('No previous Playwright report exists for qa:failed');
 const results=JSON.parse(fs.readFileSync(resultsPath,'utf8'));
 const titles=new Set();
 const walk=suites=>{for(const suite of suites??[]){for(const spec of suite.specs??[])for(const test of spec.tests??[]){if(test.results?.at(-1)?.status==='failed')titles.add(spec.title);}walk(suite.suites);}};
 walk(results.suites);
 return [...titles];
}
function escapeRegex(value){return value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
function baseArgs(){
 const args=['test','--config=playwright.independent.config.ts'];
 if(mode==='frontend')args.push('frontend.spec.ts');
 else if(mode==='all')args.push(...discoverSpecs());
 else if(mode==='failed'){
  const titles=latestFailedTitles();
  if(!titles.length)return null;
  args.push('accounts.spec.ts','frontend.spec.ts','--grep',titles.map(escapeRegex).join('|'));
 }
 else if(mode==='focused'){
  if(!process.env.SI_QA_GREP)throw Error('SI_QA_GREP is required for the focused QA mode');
  args.push('accounts.spec.ts','--grep',process.env.SI_QA_GREP);
 }
 else args.push('accounts.spec.ts');
if(['admin','seller','buyer'].includes(mode))args.push('--grep',`\\b${mode} `);
 if(mode==='benchmark')args.push('--grep','protected route /(admin/dashboard|dashboard|profile|open-enquiry-dashboard)');
 return args;
}

const selectedArgs=baseArgs();
if(mode==='failed'&&!selectedArgs){console.log('No failed tests in the previous Playwright report; nothing to rerun.');process.exit(0);}
const require=createRequire(path.join(root,'package.json'));
const authTimings=path.join(report,'auth-timings.jsonl');
const clock={databaseStart:null,dependencyStart:null,appStart:null};
const mark=(label)=>{
 const now=performance.now();
 if(label.startsWith('Creating new disposable'))clock.databaseStart=now;
 if(label.startsWith('Copying installed dependencies')){if(clock.databaseStart!==null)state.timings.databaseSetupMs=Math.round(now-clock.databaseStart);clock.dependencyStart=now;}
 if(label.startsWith('Isolated dependencies copied')){if(clock.dependencyStart!==null)state.timings.dependencyPreparationMs=Math.round(now-clock.dependencyStart);}
 if(label.startsWith('Starting isolated application'))clock.appStart=now;
 if(label.startsWith('Sandbox attested')){if(clock.appStart!==null)state.timings.applicationStartupMs=Math.round(now-clock.appStart);}
 console.log(label);
};
const archiveCurrent=stamp=>{
 const archive=path.join(report,'history',stamp);
 if(fs.existsSync(archive))return;
 const names=['results.json','qa-all.json','qa-all.html','html','artifacts','auth-timings.jsonl','run-status.json'];
 if(!names.some(name=>fs.existsSync(path.join(report,name))))return;
 fs.mkdirSync(archive,{recursive:true});
 for(const name of names)if(fs.existsSync(path.join(report,name)))fs.cpSync(path.join(report,name),path.join(archive,name),{recursive:true});
};
try{const previous=JSON.parse(fs.readFileSync(path.join(report,'run-status.json'),'utf8'));if(previous.startedAt)archiveCurrent(previous.startedAt.replace(/[:.]/g,'-'));}catch{}
const controller=new AbortController();
const cancel=()=>controller.abort();
process.on('SIGINT',cancel);process.on('SIGTERM',cancel);
let sandbox;
try{
 for(const f of ['results.json','qa-all.json','qa-all.html','auth-timings.jsonl'])fs.rmSync(path.join(report,f),{force:true});
 fs.rmSync(path.join(report,'html'),{recursive:true,force:true});
 sandbox=await openSandbox(root,'route',mark,controller.signal);
 const [[proof]]=await sandbox.db.query('SELECT DATABASE() AS database_name');
 state.sandbox={isolated:true,databaseIdentity:proof.database_name,privileges:'Restricted disposable-schema grants attested by sandbox startup'};
 const origin=new URL(sandbox.origin);
 if(!['localhost','127.0.0.1'].includes(origin.hostname)||origin.protocol!=='http:')throw Error('Non-local QA origin');
 const cli=path.join(path.dirname(require.resolve('@playwright/test/package.json')),'cli.js');
 const invoke=workers=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[cli,...selectedArgs],{cwd:root,stdio:'inherit',env:{...process.env,SI_INDEPENDENT_QA_ORIGIN:origin.origin,SI_QA_PASSWORD:sandbox.pass,SI_QA_FIXTURES:JSON.stringify(sandbox.fixtures),SI_QA_AUTH_TIMINGS:authTimings,SI_QA_WORKERS:String(workers)},signal:controller.signal});
  const started=performance.now();
  child.once('error',reject);child.once('exit',code=>resolve({exitCode:code,durationMs:Math.round(performance.now()-started),workers}));
 });
 const runs=[];
 if(mode==='benchmark'){
  for(const workers of [1,2,4]){const result=await invoke(workers);runs.push(result);if(result.exitCode!==0)break;}
  state.benchmarkRuns=runs;
  state.workers=4;
 }else{
  const result=await invoke(state.workers);runs.push(result);state.timings.testExecutionMs=result.durationMs;
 }
 state.status=runs.length===(mode==='benchmark'?3:1)&&runs.every(r=>r.exitCode===0)?'PASS':'FAIL';
 state.exitCode=runs.at(-1)?.exitCode??1;
 state.timings.testExecutionMs=mode==='benchmark'?runs.reduce((total,r)=>total+r.durationMs,0):runs[0].durationMs;
}catch(e){state.error=String(e?.message||e?.code||e||'Unknown error');console.error(state.error);}
finally{
 const cleanupStart=performance.now();
 if(sandbox)try{await sandbox.cleanup();state.cleanup=true;}catch(e){state.error=[state.error,'Cleanup: '+e.message].filter(Boolean).join('; ');state.status='BLOCKED';}
 state.timings.cleanupMs=Math.round(performance.now()-cleanupStart);
 if(fs.existsSync(authTimings)){
  const entries=fs.readFileSync(authTimings,'utf8').split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  state.authentication={workerSessions:entries,measuredCumulativeMs:entries.reduce((total,item)=>total+item.durationMs,0)};
  state.timings.authenticationMs=state.authentication.measuredCumulativeMs;
 }
 try{
  const summary=path.join(root,'scripts','independent-qa','summary.mjs');
  const generate=()=>new Promise((resolve,reject)=>{const p=spawn(process.execPath,[summary],{cwd:root,stdio:'inherit'});p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(Error(`Report generation exited ${code}`)));});
  state.finishedAt=new Date().toISOString();fs.writeFileSync(path.join(report,'run-status.json'),JSON.stringify(state,null,2));
  const reportStarted=performance.now();await generate();state.timings.reportGenerationMs=Math.round(performance.now()-reportStarted);
  state.finishedAt=new Date().toISOString();fs.writeFileSync(path.join(report,'run-status.json'),JSON.stringify(state,null,2));await generate();
  archiveCurrent(state.startedAt.replace(/[:.]/g,'-'));
 }catch(e){state.error=[state.error,'Report generation: '+e.message].filter(Boolean).join('; ');state.status='BLOCKED';fs.writeFileSync(path.join(report,'run-status.json'),JSON.stringify(state,null,2));}
 state.finishedAt=new Date().toISOString();
 fs.writeFileSync(path.join(report,'run-status.json'),JSON.stringify(state,null,2));
 console.log(JSON.stringify(state,null,2));
 process.exitCode=state.status==='PASS'&&state.cleanup?0:1;
}
