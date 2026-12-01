/** BULK196 full static method/path audit — no DB connection, no network, no writes to application.
 * Audits BOTH src/app/v2/api and src/app/api, and all other app-route files.
 * A native method/path match proves only registration coverage, NOT Express business parity.
 */
import {readFileSync,writeFileSync,readdirSync,existsSync,mkdirSync} from 'node:fs';
import {join,relative,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const project=join(dirname(fileURLToPath(import.meta.url)),'..');
const legacyCsv=join(project,'migration/phase57-express-endpoints.csv');
const reports=join(project,'migration/reports');
const normalize=x=>(String(x||'').split('?')[0].replace(/\/$/,'').replace(/\[[^\]/]+\]/g,':param').replace(/:[A-Za-z_][\w-]*/g,':param')||'/');
function parseCsv(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
  else if(c===','&&!quoted){row.push(cell);cell='';}
  else if((c==='\r'||c==='\n')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x))rows.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(quoted)throw Error('Malformed CSV');if(cell||row.length){row.push(cell);rows.push(row);}
 const [head,...data]=rows;
 return data.map(values=>Object.fromEntries(head.map((h,i)=>[h,values[i]||''])));
}
function walk(dir){
 if(!existsSync(dir))return [];
 return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):(e.isFile()&&/^route\.(?:ts|tsx|js|mjs)$/.test(e.name))?[join(dir,e.name)]:[]);
}
function exportedMethods(src){
 const m=new Set();let x;
 const patterns=[/\bexport\s+(?:(?:async\s+)?function\s+|(?:const|let|var)\s+)(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g,
 /\bexport\s*\{([^}]+)\}/g];
 while((x=patterns[0].exec(src)))m.add(x[1]);
 while((x=patterns[1].exec(src))){
  for(const a of x[1].split(',')){
   const name=a.trim().split(/\s+as\s+/i).at(-1)?.trim();
   if(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'].includes(name))m.add(name);
  }
 }
 return [...m];
}
function routePath(abs){
 const path=relative(join(project,'src/app'),abs).split(sep).join('/').replace(/\/route\.(ts|tsx|js|mjs)$/,'');
 return '/'+path.split('/').filter(x=>x&&!/^\([^/]+\)$/.test(x)).map(x=>x.startsWith('[')?':param':x).join('/');
}
function getConfig(){
 const names=['next.config.ts','next.config.mjs','next.config.js','src/proxy.ts','src/middleware.ts','middleware.ts','src/app/v2/api/[...legacy]/route.ts'];
 return names.filter(n=>existsSync(join(project,n))).map(file=>({file,content:readFileSync(join(project,file),'utf8')}));
}
function literalRewrites(config){
 const candidates=[];
 for(const item of config.filter(x=>/next\.config/.test(x.file))){
  // Parse only literal static source + destination pairs, not dynamic JS expressions.
  for(const match of item.content.matchAll(/\{[^{}]*?source\s*:\s*['"]([^'"{}]+)['"][^{}]*?destination\s*:\s*['"]([^'"{}]+)['"][^{}]*?\}/gs)){
   candidates.push({source:match[1],destination:match[2],config:item.file});
  }
 }
 return candidates;
}
const csv=readFileSync(legacyCsv,'utf8');const legacy=parseCsv(csv);
if(legacy.length!==516)throw Error('Original Express inventory must be exactly 516 records; got '+legacy.length);
const rawPaths=new Set(legacy.map(x=>x.method+' '+normalize(x.legacy_path)));
if(rawPaths.size!==516)throw Error('Duplicate normalized registration keys in source; this audit requires unique keys');
const files=walk(join(project,'src/app'));
const handlers=files.map(file=>{
 const rel=relative(project,file).split(sep).join('/');
 const content=readFileSync(file,'utf8');
 const methods=exportedMethods(content);
 const bridge=/\blegacyExpressBridgeRequest\b|\blocalLegacyExpressBridge\b/.test(content);
 const proxy=/NEXT_PUBLIC_API_BASE_URL|(?<![A-Za-z])fetch\s*\(\s*new URL\s*\(/.test(content);
 const incomplete=/\b501\b|NOT_IMPLEMENTED|TODO_IMPLEMENT/.test(content);
 return {path:normalize(routePath(file)),rel,methods,bridge,proxy,incomplete};
});
const direct=new Map();for(const h of handlers){for(const m of h.methods){const key=m+' '+h.path;direct.set(key,[...(direct.get(key)||[]),h]);}}
const rewrites=literalRewrites(getConfig());
const rows=legacy.map((old,i)=>{
 const key=old.method+' '+normalize(old.legacy_path);const candidates=direct.get(key)||[];
 const native=candidates.filter(x=>!x.bridge&&!x.incomplete);
 const bridgeOnly=candidates.length>0&&native.length===0;
 const explicitRewrite=rewrites.flatMap(x=>normalize(x.source)===normalize(old.legacy_path)?(direct.get(old.method+' '+normalize(x.destination))||[]).filter(y=>!y.bridge&&!y.incomplete).map(y=>({file:y.rel,via:x.config,destination:x.destination})):[]);
 let category=native.length?'NATIVE_METHOD_PRESENT':explicitRewrite.length?'EXPLICIT_REWRITE_TO_NATIVE':bridgeOnly?'PROXY_OR_INCOMPLETE':'NO_NATIVE_METHOD';
 const closest=handlers.filter(h=>h.rel.startsWith('src/app/api/')&&h.methods.includes(old.method)&&h.path.split('/').at(-1)===normalize(old.legacy_path).split('/').at(-1)).slice(0,3).map(h=>h.rel);
 return {row:i+1,method:old.method,path:old.legacy_path,express_router:old.route_file,category,handler_files:native.map(h=>h.rel),rewrites:explicitRewrite,alternate_api_tree_candidates:closest};
});
const counts={express_registrations:516,native_method_present:rows.filter(x=>x.category==='NATIVE_METHOD_PRESENT').length,explicit_rewrite_to_native:rows.filter(x=>x.category==='EXPLICIT_REWRITE_TO_NATIVE').length,proxy_or_incomplete:rows.filter(x=>x.category==='PROXY_OR_INCOMPLETE').length,no_native_method:rows.filter(x=>x.category==='NO_NATIVE_METHOD').length};
counts.no_dedicated_native_or_rewrite=counts.proxy_or_incomplete+counts.no_native_method;
const unconverted=rows.filter(x=>x.category==='NO_NATIVE_METHOD'||x.category==='PROXY_OR_INCOMPLETE');
function archivedReport(relativePath){
 const filename=join(project,relativePath);
 if(!existsSync(filename))return {available:false};
 try{return {available:true,content:JSON.parse(readFileSync(filename,'utf8'))};}
 catch{return {available:true,parse_error:true};}
}
const old100=archivedReport('migration/reports/bulk100-api-inventory.json');
const oldWorklist=archivedReport('migration/reports/full-api-migration-worklist.json');
const originalRouteFolder=join(project,'legacy/sourceindia-express/routes');
const originalRouterFiles=[...new Set(legacy.map(x=>x.route_file))];
const absentRouters=originalRouterFiles.filter(n=>!existsSync(join(originalRouteFolder,n)));
const inventoryScripts=['scripts/api-migration-inventory.mjs','scripts/full-api-worklist.mjs'];
const priorEvidence={
  original_routers:{expected:originalRouterFiles.length,found:originalRouterFiles.length-absentRouters.length,missing:absentRouters},
  inventory_scripts:inventoryScripts.map(file=>({file,present:existsSync(join(project,file)),references_csv:existsSync(join(project,file))&&readFileSync(join(project,file),'utf8').includes('phase57-express-endpoints.csv')})),
  old_bulk100:{available:old100.available,generated_at:old100.content?.generated_at||null,legacy_registrations:old100.content?.legacy?.registrations||null,next_route_files:old100.content?.next?.route_files||null},
  old_full_worklist:{available:oldWorklist.available,legacy_registrations:oldWorklist.content?.counts?.legacy_registrations||null,static_candidates:oldWorklist.content?.counts?.static_candidates||null,fully_parity_verified_at_generation:oldWorklist.content?.counts?.fully_parity_verified??null},
};
if(oldWorklist.content?.rows?.length&&oldWorklist.content.rows.length!==516)throw Error('full-api-worklist disagrees with 516 Express registrations');
if(old100.content?.legacy?.registrations&&old100.content.legacy.registrations!==516)throw Error('Old api:inventory disagrees with 516 Express registrations');
const data={generated_at:new Date().toISOString(),inventory_sha256:createHash('sha256').update(csv).digest('hex'),counts,
 warnings:['This is an exact static METHOD/PATH census of the working tree, not an Express behavioral-parity result.',
 'A direct method can still proxy a live API, use a 501 deep in a helper, or differ from Express business logic.',
 'The catch-all src/app/v2/api/[...legacy]/route.ts is not considered a converted endpoint.',
 'Dynamic rewrite/proxy code cannot be proved via literal static extraction; review the included source files manually.'],
 prior_reports:priorEvidence,inspected:{next_api_roots:['src/app/v2/api','src/app/api','src/app/admin/api'],route_files:files.length,method_declarations:handlers.reduce((a,x)=>a+x.methods.length,0),
 route_files_by_tree:{v2:handlers.filter(x=>x.rel.startsWith('src/app/v2/api/')).length,api:handlers.filter(x=>x.rel.startsWith('src/app/api/')).length,admin_api:handlers.filter(x=>x.rel.startsWith('src/app/admin/api/')).length},
 config_sources:getConfig().map(x=>x.file),literal_rewrites:rewrites,existing_api_inventory:existsSync(join(project,'scripts/api-migration-inventory.mjs')),existing_full_worklist:existsSync(join(project,'scripts/full-api-worklist.mjs'))},
 first_12_unmatched:unconverted.slice(0,12),rows};
mkdirSync(reports,{recursive:true});
const reportFile=join(reports,'bulk196-full-method-coverage.json');writeFileSync(reportFile,JSON.stringify(data,null,2)+'\n');
console.log('BULK196 / Express 516 route static method-path audit');
console.log('Exact working-tree method coverage: '+JSON.stringify(counts));
console.log('Scanned: '+JSON.stringify(data.inspected.route_files_by_tree)+'; config: '+data.inspected.config_sources.join(', '));
console.log('First 12 without dedicated native method/rewrite:');
for(const x of data.first_12_unmatched)console.log(String(x.row).padStart(3)+'  '+x.method.padEnd(6)+' '+x.path+'  ['+x.category+']');
console.log('Prior inventory/worklist: '+JSON.stringify(priorEvidence.old_bulk100)+'; '+JSON.stringify(priorEvidence.old_full_worklist));
console.log('Express router files: '+priorEvidence.original_routers.found+'/'+priorEvidence.original_routers.expected);
console.log('Report: migration/reports/bulk196-full-method-coverage.json');
console.log('IMPORTANT: This number is NOT fully unconverted behavior or 516-route parity verification.');
