/** BULK233 - complete static source inventory under src/app/admin plus imported UI helpers.
 * This is an evidence inventory, not a claim that every runtime request is verified.
 * READ-ONLY to src and DB; reports contain source locations/paths, never credentials or row data. */
import {existsSync,readdirSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,relative,resolve,dirname,extname,sep} from 'node:path';
import ts from 'typescript';
const cwd=process.cwd();
const admin=join(cwd,'src/app/admin');
if(!existsSync(admin))throw Error('BULK233: src/app/admin not found');
const textFile=p=>/\.(tsx?|jsx?|mjs)$/.test(p)&&!p.endsWith('.test.mjs');
const filesUnder=(p)=>{if(!existsSync(p))return [];const result=[];for(const d of readdirSync(p,{withFileTypes:true})){if(['node_modules','.next'].includes(d.name))continue;const x=join(p,d.name);if(d.isDirectory())result.push(...filesUnder(x));else if(d.isFile()&&textFile(x))result.push(x);}return result;};
const allAdmin=filesUnder(admin),uiAdmin=allAdmin.filter(p=>!/[/\\]route\.(?:ts|js)$/.test(p));
const sourceRoot=join(cwd,'src')+sep;
const uiFiles=new Set(uiAdmin);
const queue=[...uiAdmin];
const resolveImport=(from,spec)=>{
  let base;if(spec.startsWith('@/'))base=join(cwd,'src',spec.slice(2));else if(spec.startsWith('./')||spec.startsWith('../'))base=resolve(dirname(from),spec);else return null;
  for(const p of [base,base+'.tsx',base+'.ts',base+'.jsx',base+'.js',join(base,'index.tsx'),join(base,'index.ts')])if(existsSync(p)&&p.startsWith(sourceRoot))return p;
  return null;
};
// Follow UI imports, not every server-only handler imported by a route adapter.
while(queue.length&&uiFiles.size<1800){const p=queue.shift();const src=readFileSync(p,'utf8');
 const sf=ts.createSourceFile(p,src,ts.ScriptTarget.Latest,true,p.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 sf.forEachChild(n=>{if(ts.isImportDeclaration(n)&&ts.isStringLiteral(n.moduleSpecifier)){const next=resolveImport(p,n.moduleSpecifier.text);if(next&&!uiFiles.has(next)&&!next.includes('/v2/api/')&&!next.includes('/api/')&&!/[/\\]route\.(ts|js)$/.test(next)){uiFiles.add(next);queue.push(next);}}});
}
const adapters=allAdmin.filter(p=>/[/\\]route\.(ts|js)$/.test(p));
const routes=filesUnder(join(cwd,'src/app/v2/api')).filter(p=>/[/\\]route\.(ts|js)$/.test(p));
const nativeRoute=new Set(routes.map(p=>relative(join(cwd,'src/app/v2/api'),dirname(p)).replace(/\\/g,'/')));
const routeCache=new Map();
const routeMatch=(root,path)=>{
  const requested=path.split('?')[0].replace(/^\/+|\/+$/g,'');if(!requested)return false;
  if(!routeCache.has(root))routeCache.set(root,filesUnder(root).filter(f=>/[/\\]route\.ts$/.test(f)));
  return routeCache.get(root).some(file=>{
    const parts=relative(root,dirname(file)).replace(/\\/g,'/').split('/');const needle=requested.split('/');
    if(parts.length!==needle.length && !parts.at(-1)?.startsWith('[...'))return false;
    for(let j=0;j<parts.length;j++){const x=parts[j];if(/^\[\.\.\..+\]$/.test(x))return true;if(/^\[[^\]]+\]$/.test(x))continue;if(x!==needle[j])return false;}return parts.length===needle.length;
  });
};
const pathRx=/\/(?:admin|v2\/api|api)\/[\w\-\[\]\/.$%{}:]+(?:\?[^'"`\s)\]}<>]*)?/g;
const requestFunctions=/(?:fetch|apiFetch|getAdminMemberData|axios|apiClient|\.get|\.post|\.put|\.delete|\.patch)/i;
const endpoints=[];const queryKeys=[];const unresolvable=[];
const position=(sf,n)=>{const p=sf.getLineAndCharacterOfPosition(n.getStart(sf));return p.line+1};
const recordEndpoint=(file,line,raw,source,method='UNKNOWN')=>{
  let value=raw.replace(/\$\{[^}]*\}/g,'{dynamic}');
  if(/^\/admin\/(?:api\/local\/|[\w-]+-data(?:[/?]|$))/.test(value)||value.includes('/v2/api/')||value.startsWith('/api/')){
    const existing=endpoints.some(e=>e.file===file&&e.line===line&&e.url===value&&e.source===source);if(!existing)endpoints.push({file,line,url:value,source,method});
  }
};
const pathRel=p=>relative(cwd,p).replace(/\\/g,'/');
for(const file of [...uiFiles].sort()){
 const src=readFileSync(file,'utf8');const rel=pathRel(file);
 const sf=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true,/\.(jsx|tsx)$/.test(file)?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 const lines=src.split(/\r?\n/);
 for(let i=0;i<lines.length;i++){
  const l=lines[i];const matched=[...l.matchAll(pathRx)];for(const m of matched)recordEndpoint(rel,i+1,m[0],'SOURCE_LITERAL');
  for(const k of l.matchAll(/\b(action|kind|type|variant|view|sortBy|status)\s*=\s*([\w-]+)/g))queryKeys.push({file:rel,line:i+1,key:k[1],value:k[2],source:'INLINE_QUERY'});
 }
 const walk=n=>{
  if(ts.isNewExpression(n)&&n.expression.getText(sf)==='URLSearchParams'&&n.arguments?.length===1&&ts.isObjectLiteralExpression(n.arguments[0])){
    for(const prop of n.arguments[0].properties){
      if(ts.isPropertyAssignment(prop)){
        const key=ts.isIdentifier(prop.name)||ts.isStringLiteralLike(prop.name)?prop.name.text:'';
        if(['action','kind','type','variant','view','sortBy','sort','status','getInactive','getDeleted','getNotApproved'].includes(key)){
          const value=ts.isStringLiteralLike(prop.initializer)?prop.initializer.text:prop.initializer.getText(sf).replace(/\s+/g,' ').slice(0,90);
          queryKeys.push({file:rel,line:position(sf,prop),key,value,source:'URLSearchParams.object'});
        }
      }
    }
  }
  if(ts.isCallExpression(n)){
    const callee=n.expression.getText(sf);
    const loc=position(sf,n);
    if(requestFunctions.test(callee)){
      const sample=n.getText(sf).replace(/\s+/g,' ').slice(0,260);
      // Preserve dynamic requests as a separate inventory: do not misreport them as native/missing.
      if(!/\/admin\/|\/v2\/api\/|\/api\//.test(sample))unresolvable.push({file:rel,line:loc,callee,sample});
      for(const m of sample.matchAll(pathRx))recordEndpoint(rel,loc,m[0],'CALL_EXPRESSION',/\.post\b/i.test(callee)?'POST':/fetch|\.get|apiFetch/i.test(callee)?'GET_OR_DYNAMIC':'UNKNOWN');
    }
    if(/\.(?:set|append)$/.test(callee)&&n.arguments.length>=2){
      const [a,b]=n.arguments;
      if(ts.isStringLiteralLike(a)){const key=a.text;if(['action','kind','type','variant','view','sortBy','sort','status','getInactive','getDeleted','getNotApproved'].includes(key)){
        const val=ts.isStringLiteralLike(b)?b.text:b.getText(sf).replace(/\s+/g,' ').slice(0,90);
        queryKeys.push({file:rel,line:loc,key,value:val,source:'URLSearchParams.set'});
      }}
    }
  }
  ts.forEachChild(n,walk);
 };walk(sf);
}
// Classify only direct literal endpoints. Unknown dynamic code cannot be certified from a static scanner.
const known=new Map();const adapterCache=new Map();
for(const e of endpoints){
 const parsed=e.url.split('?');const cleanPath=parsed[0].replace(/\{dynamic\}/g,'1');
 let state='UNKNOWN_DYNAMIC',detail='dynamic interpolation or non-endpoint string';
 if(e.url.includes('{dynamic}')||/[:{}]/.test(cleanPath)){state='DYNAMIC_REVIEW';detail='requires runtime URL resolution';}
 else if(cleanPath.startsWith('/admin/')){
   const adapterName=cleanPath.split('/')[2]||'';
   const adapter=join(cwd,'src/app/admin',adapterName,'route.ts');
   if(existsSync(adapter)){
     const text=adapterCache.get(adapter)??readFileSync(adapter,'utf8');adapterCache.set(adapter,text);
     const p=new URLSearchParams(parsed[1]||'');const action=p.get('action'),kind=p.get('kind');
     if(!/readAdminSession\s*\(/.test(text)){state='AUTH_REVIEW';detail='Admin adapter has no detected signed-session guard';}
     else if(action&&!text.includes(action)){state='ACTION_REVIEW';detail='action value not seen in adapter source';}
     else if(kind&&!text.includes(kind)){state='KIND_REVIEW';detail='kind value not seen in adapter source';}
     else{state='ADAPTER_PRESENT';detail='signed adapter exists; data shape/runtime not verified';}
   }else if(routeMatch(admin,cleanPath.replace('/admin/',''))){state='ADMIN_ROUTE_PRESENT';detail='Admin route registered';}
   else{state='MISSING_ADMIN_ROUTE';detail='no matching Admin route.ts found';}
 }else if(cleanPath.startsWith('/v2/api/')){
   if(routeMatch(join(cwd,'src/app/v2/api'),cleanPath.slice('/v2/api/'.length))){state='NATIVE_ROUTE_PRESENT';detail='registered native V2 route; runtime not verified';}
   else {state='MISSING_NATIVE_ROUTE';detail='native V2 route not found';}
 }else if(cleanPath.startsWith('/api/')){
   if(routeMatch(join(cwd,'src/app/api'),cleanPath.slice('/api/'.length))){state='APP_API_PRESENT';detail='Next app API route registered';}
   else {state='MISSING_APP_ROUTE';detail='Next app API route not found';}
 }
 Object.assign(e,{state,detail});
 const k=e.url+'|'+e.state;const out=known.get(k)??{url:e.url,state:e.state,detail:e.detail,refs:[]};out.refs.push(e.file+':'+e.line);known.set(k,out);
}
const unique=[...known.values()].sort((a,b)=>{
 const priority=x=>/dashboard|graphs?|counts?|sellers|inactive/i.test(x.url)?0:1;
 return priority(a)-priority(b)||a.url.localeCompare(b.url);
});
const pending=unique.filter(x=>!['ADAPTER_PRESENT','NATIVE_ROUTE_PRESENT','APP_API_PRESENT','ADMIN_ROUTE_PRESENT'].includes(x.state));
const batches=[];for(let i=0;i<pending.length;i+=12)batches.push({label:'BULK'+(234+batches.length),items:pending.slice(i,i+12)});
const serverReads=['/admin/member-data?kind=sellers&action=list&variant=all&page=1&limit=25','/admin/member-data?kind=sellers&action=list&variant=inactive&page=1&limit=25','/v2/api/sellers/count','/v2/api/buyers/count','/v2/api/sellers/chart','/v2/api/buyers/chart'];
// Safe dynamic live-probe candidates from literal paths only; do not auto-send writes, IDs or secrets.
const safeLive=unique.filter(x=>['ADAPTER_PRESENT','NATIVE_ROUTE_PRESENT','ADMIN_ROUTE_PRESENT'].includes(x.state)&&!x.url.includes('{dynamic}')&&
 /(?:dashboard|sellers|buyers|count|chart|graph)/i.test(x.url)&&!/(?:^|[?&])(?:token|password|email|secret)=/i.test(x.url)&&!x.url.includes(':')).map(x=>x.url);
const report={generated:new Date().toISOString(),adminFiles:allAdmin.length,uiAndReachableFiles:uiFiles.size,adapterFiles:adapters.length,nativeRouteFiles:nativeRoute.size,
 sourceCallReferences:endpoints.length,distinctCallContracts:unique.length,queryValues:queryKeys.length,unresolvedDynamicCalls:unresolvable.length,
 calls:unique,queryKeys,endpointSites:endpoints,unresolvedCalls:unresolvable,reviewBatches:batches,coreLiveProbes:serverReads,staticLiveProbes:safeLive.slice(0,50),
 caveat:'Static inventory may include nonexecuting strings and cannot resolve all runtime-generated URLs or certify complete browser/authenticated parity.'};
const outDir=join(cwd,'migration/reports');mkdirSync(outDir,{recursive:true});
writeFileSync(join(outDir,'bulk233-admin-full-api-inventory.json'),JSON.stringify(report,null,2)+'\n');
const md=['# BULK233 — full Admin source API inventory','',`Scanned ${allAdmin.length} src/app/admin files and ${uiFiles.size} UI/import-reachable files; ${adapters.length} route adapters, ${nativeRoute.size} explicit native V2 route files.`,
`Found ${endpoints.length} file/line API references (${unique.length} unique endpoint/state groups), ${queryKeys.length} query/action references, ${unresolvable.length} dynamic helper call candidates.`,
'**This is a static inventory, not a claim of complete UI runtime coverage.** No DB writes or auth data collected.','',
'## Exact distinct API references',...unique.map(x=>`- [${x.state}] \`${x.url}\` — ${x.detail}; ${x.refs.slice(0,8).join(', ')}${x.refs.length>8?' ...':''}`),'',
'## Source query parameter values',...queryKeys.map(x=>`- \`${x.file}:${x.line}\` — ${x.key}=${x.value} (${x.source})`),'',
'## Dynamic API call candidates requiring runtime verification',...unresolvable.slice(0,300).map(x=>`- \`${x.file}:${x.line}\` — ${x.callee}: \`${x.sample.replace(/`/g,'\\`')}\``),'',
'## Remaining review batches (12 maximum each)',...batches.flatMap(x=>[`### ${x.label}`,...x.items.map(y=>`- \`${y.url}\` — ${y.state}`)]),'',
'## Acceptance gates','- Dashboard counts & both graphs signed Admin HTTP 200 and valid JSON shape','- Sellers and inactive sellers real paginated data + counts','- Every Admin UI load/filter/modal dynamic request tested with signed cookie','- QA writes only against isolated QA DB/storage','- Legacy bridge still default-deny; no Express process',''];
writeFileSync(join(outDir,'bulk233-admin-full-api-inventory.md'),md.join('\n'));
console.log('BULK233 SOURCE AUDIT: admin files='+allAdmin.length+' reachable UI files='+uiFiles.size+' contracts='+unique.length+' unresolved dynamic calls='+unresolvable.length+' review batches='+batches.length);
console.log('Reports: migration/reports/bulk233-admin-full-api-inventory.{json,md}');