import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

// Use actual copied dependencies, not a junction into the original application.
// No package install or network access; do not copy dependency build caches.
export async function copyLocalDependencies(root, workspace, signal, log = ()=>{}) {
  const source=path.join(root,'node_modules'), target=path.join(workspace,'node_modules');
  if(!fs.statSync(source).isDirectory()) throw Error('Project node_modules is missing; install project dependencies first');
  if(fs.existsSync(target)) throw Error('QA dependency destination must be fresh');
  const sourceRoot=fs.realpathSync(source);
  const inside=(base,p)=>{const r=path.relative(base,p);return r===''||(!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep));};
  log('Copying installed dependencies into isolated workspace (no npm install)');
  await fs.promises.cp(source,target,{recursive:true,dereference:true,force:false,errorOnExist:true,filter:async p=>{
    if(signal?.aborted) throw Error('Cancelled during QA dependency copy');
    const relative=path.relative(source,p);
    if(relative.split(path.sep).includes('.cache'))return false;
    const resolved=await fs.promises.realpath(p);
    if(!inside(sourceRoot,resolved))throw Error('Dependency points outside installed node_modules: '+relative+'; cannot safely copy');
    return true;
  }});
  const next=path.join(target,'next','dist','bin','next');
  if(!fs.statSync(next).isFile()||!inside(fs.realpathSync(target),fs.realpathSync(next)))throw Error('Copied Next.js CLI is missing or outside QA workspace');
  if(fs.lstatSync(target).isSymbolicLink())throw Error('QA node_modules must not be a junction or symlink');
  log('Isolated dependencies copied; starting workspace-local Next.js with Turbopack');
  return next;
}

export function devArguments(next,port){return [next,'dev','--turbopack','--hostname','127.0.0.1','--port',String(port)];}

// Do not parse HTML errors as JSON or hide a persistent compiler failure behind
// hundreds of identical HTTP 500 probes. Identity mismatch always fails closed.
export async function waitForProof({origin,expected,child,signal,log=()=>{},getLaunchError=()=>null,fetcher=fetch,timeout=300000,interval=1200,maxServerErrors=3}) {
  const end=Date.now()+timeout;let last='No response',errors=0;
  while(Date.now()<end&&!signal?.aborted&&child.exitCode===null&&!child.signalCode&&!getLaunchError()){
    let r;
    try{r=await fetcher(origin+'/api/freshqa-proof',{signal:AbortSignal.any([AbortSignal.timeout(Math.max(1,Math.min(30000,end-Date.now()))),...(signal?[signal]:[])]),redirect:'manual'});}
    catch(e){last=e.name+': '+e.message;errors=0;}
    if(r){
      last='HTTP '+r.status+' from /api/freshqa-proof';
      if(r.ok){let p;try{p=await r.json();}catch{throw Error('QA proof returned non-JSON success response; isolation not established');}
        if(p?.nonce!==expected.nonce||p?.db!==expected.db||!String(p?.account).startsWith(expected.user+'@'))throw Error('QA proof identity mismatch; isolation not established');
        return;
      }
      if(r.body)await r.body.cancel().catch(()=>{});
      if(r.status>=500){errors++;log('QA proof HTTP '+r.status+' ('+errors+'/'+maxServerErrors+'); see first compiler/server error above');if(errors>=maxServerErrors)break;}
      else{errors=0;if(r.status>=300&&r.status<400)throw Error('QA proof redirected; isolation not established');}
    }
    if(!signal?.aborted)await delay(interval,undefined,signal?{signal}:undefined).catch(e=>{if(!signal?.aborted)throw e;});
  }
  throw Error(signal?.aborted?'Cancelled during sandbox startup':'Isolated app attestation failed: '+last+'; child exit='+child.exitCode+'; signal='+(child.signalCode||'none')+(getLaunchError()?'; spawn failed':'')+'; inspect first QA startup error');
}
