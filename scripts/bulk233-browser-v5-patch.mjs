/** BULK233 v5: browser-only repair. Windows parent process exit 0 may precede child browser CDP startup. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const target='scripts/check-bulk233-admin-browser.mjs';
assert.ok(existsSync(target),'BULK233 v5 SAFE STOP: browser checker absent; v3/v4 must be installed');
const raw=readFileSync(target,'utf8');
const nl=raw.includes('\r\n')?'\r\n':'\n';
let source=raw.replace(/\r\n/g,'\n');
if(source.includes('BULK233_V5_CDP_ATTACH_AFTER_PARENT_EXIT')){
 console.log('BULK233 v5 already installed; no browser checker changes');
 process.exit(0);
}
const begin=" const attempted=[];let port=0;";
const end=" if(!port)throw Error('Edge/Chrome headless launch failed: '+attempted.join(' | '));";
const count=(s,t)=>s.split(t).length-1;
assert.equal(count(source,begin),1,'BULK233 v5 SAFE STOP: v4 launch-block start anchor missing/duplicated');
assert.equal(count(source,end),1,'BULK233 v5 SAFE STOP: v4 launch-block end anchor missing/duplicated');
assert.ok(source.includes('const browserCandidates=()=>')&&source.includes('DevToolsActivePort'),'BULK233 v5 SAFE STOP: v4 browser structure not found');
assert.ok(source.includes("cdp.on('Fetch.requestPaused'")&&source.includes("'Fetch.failRequest'")&&source.includes("'Network.setCookie'")&&source.includes("'bulk233-admin-browser-live.md'"),'BULK233 v5 SAFE STOP: expected safety/report checks missing');
const start=source.indexOf(begin),stop=source.indexOf(end)+end.length;
assert.ok(stop>start,'BULK233 v5 SAFE STOP: invalid browser block bounds');
const updated=String.raw` // BULK233_V5_CDP_ATTACH_AFTER_PARENT_EXIT
 // Windows Edge/Chrome launchers may exit with status 0 while a child process is still
 // creating DevTools. Do not interpret parent exit 0 as a launch failure.
 const freeDebugPort=async()=>new Promise((ok,fail)=>{
  const server=createServer();server.once('error',fail);
  server.listen(0,'127.0.0.1',()=>{
   const address=server.address();
   server.close(err=>err?fail(err):ok(address.port));
  });
 });
 const attempted=[];let port=0;
 for(const binary of candidates){
  if(port)break;
  for(const mode of ['--headless=new','--headless']){
   let stderr='',spawnFailure='';
   profile=mkdtempSync(join(tmpdir(),'bulk233-admin-'));
   const requestedPort=await freeDebugPort();
   const flags=[mode,'--disable-gpu','--disable-extensions','--disable-background-networking','--no-first-run','--no-default-browser-check',
    '--remote-debugging-address=127.0.0.1','--remote-allow-origins=*','--remote-debugging-port='+requestedPort,
    '--user-data-dir='+profile,'--window-size=1440,900','about:blank'];
   child=spawn(binary,flags,{stdio:['ignore','ignore','pipe'],windowsHide:true});
   child.on('error',e=>{spawnFailure=String(e?.code||'startup error')});
   child.stderr?.on('data',buf=>{stderr=(stderr+String(buf)).slice(-3200)});
   let lastDiagnostic='CDP endpoint not ready';
   for(let n=0;n<112;n++){
    if(spawnFailure)break;
    // Probe both the requested explicit port and any port written to the isolated profile.
    const possiblePorts=[requestedPort];
    const portFile=join(profile,'DevToolsActivePort');
    if(existsSync(portFile))try{
      const p=Number(readFileSync(portFile,'utf8').split(/\r?\n/)[0]);
      if(Number.isInteger(p)&&p>0&&p<65536&&p!==requestedPort)possiblePorts.push(p);
    }catch{}
    for(const candidatePort of possiblePorts){
     try{
      const response=await fetch('http://127.0.0.1:'+candidatePort+'/json/version',{signal:AbortSignal.timeout(450)});
      if(!response.ok)continue;
      const info=await response.json();
      if(typeof info.Browser==='string'&&typeof info.webSocketDebuggerUrl==='string'){
       port=candidatePort;break;
      }
     }catch(e){lastDiagnostic=String(e?.cause?.code||e?.code||e?.name||'CDP endpoint not ready')}
    }
    if(port)break;
    // Some Windows browser launchers exit 0 and detach the real browser process.
    // Keep polling for a bounded period instead of failing immediately.
    if(child.exitCode!==null&&child.exitCode!==0&&n>=3)break;
    await pause(125);
   }
   if(port){console.log('BULK233 browser launched: '+browserName(binary)+' ('+mode+', localhost CDP ready)');break;}
   const exit=child.exitCode===null?'not running/unknown':String(child.exitCode);
   const reason=spawnFailure||browserLaunchHint(stderr);
   attempted.push(browserName(binary)+' '+mode+': parentExit='+exit+', CDP='+lastDiagnostic+', '+reason);
   try{child.kill()}catch{}
   if(process.platform==='win32'&&child.pid)spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:4000});
   try{rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100})}catch{}
   child=undefined;profile=undefined;
  }
 }
 if(!port)throw Error('Edge/Chrome local DevTools startup failed: '+attempted.join(' | '));`;
source=source.slice(0,start)+updated+source.slice(stop);
source="import {createServer} from 'node:net';\n"+source;
for(const fragment of ["cdp.on('Fetch.requestPaused'","'Fetch.failRequest'","'Network.setCookie'","'bulk233-admin-browser-live.md'", "if(browserState!=='STARTED'||fail||review"]){
 assert.ok(source.includes(fragment),'BULK233 v5 SAFE STOP: lost safety/report contract '+fragment);
}
if(nl==='\r\n')source=source.replace(/\n/g,'\r\n');
writeFileSync(target,source,'utf8');
console.log('BULK233 v5 browser-only CDP startup patch installed. No src or DB edits.');
