import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const verbs = ['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'];
export function discover(root=process.cwd()) {
 const base=path.join(root,'src','app'); const out=[];
 function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})) {const f=path.join(dir,e.name); if(e.isDirectory()){if(!e.name.startsWith('_')&&!e.name.startsWith('@'))walk(f);continue;}
 if(!/^(page|route)\.(tsx?|jsx?)$/.test(e.name))continue;
 const url='/'+path.relative(base,dir).split(path.sep).filter(x=>x&&!/^\(.*\)$/.test(x)).join('/');
 const file=path.relative(root,f).split(path.sep).join('/');
 if(url.startsWith('/qa-test-center')||url.startsWith('/api/qa-test-center'))continue;
 const area=url.startsWith('/admin')?'Admin':url.startsWith('/seller')?'Seller':url.startsWith('/buyer')?'Buyer':'Public / API';
 if(e.name.startsWith('page.')){out.push({url,file,area,kind:'page',method:'GET'});continue;}
 const ast=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true); const names=new Set();
 for(const n of ast.statements){if(ts.isExportDeclaration(n)&&n.exportClause&&ts.isNamedExports(n.exportClause))for(const x of n.exportClause.elements)names.add(x.name.text);
 if(n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){if(n.name)names.add(n.name.text);if(ts.isVariableStatement(n))for(const d of n.declarationList.declarations)names.add(d.name.getText(ast));}}
 const methods=verbs.filter(v=>names.has(v)); for(const method of methods.length?methods:['UNKNOWN'])out.push({url,file,area,kind:'api',method});
 }} walk(base);return out.sort((a,b)=>a.url.localeCompare(b.url)||a.method.localeCompare(b.method));
}
const safeMethods=new Set(['GET','HEAD','OPTIONS']);
const suspicious=/(?:^|[\/_-])(logout|signout|delete|remove|send|otp|reset|approve|reject|restore|toggle|activate|deactivate|cron|sync|export|download|unsubscribe|verify|track|increment|update|create|register|login|callback|webhook)(?:$|[\/_-])/i;
export function plan(item,fixtures,mode){
 const f=fixtures[item.method+' '+item.url];const url=f?.url||item.url;
 if(!url.startsWith('/')||url.startsWith('//')||url.includes('\\')||/[\r\n]/.test(url)||url.includes('['))return {skip:'Missing concrete local URL / dynamic fixture'};
 if(!safeMethods.has(item.method))return {skip:'Write or unknown method: isolated database and verified CRUD fixture required'};
 if(!f&&item.kind==='api'&&(suspicious.test(item.url)||!/(?:^|\/)(count|chart|server-side|filtered|summary|list|colors)(?:$|\/)/.test(item.url)))return {skip:'Unreviewed GET side effects or contract; explicit read-only fixture required'};
 if(f&&(!Array.isArray(f.expected)||f.expected.length===0))return {skip:'Missing explicit expected HTTP statuses'};
 return {url,expected:f?.expected||[200],contains:f?.contains,role:f?.role||(item.url.startsWith('/admin/')||item.url==='/admin'?'admin':'anonymous'),contract:!!f&&!f.observation};
}
function headersFor(role,u,sessions={}){const h={};if(role==='admin'&&/^\/admin(?:\/|$)/.test(u.pathname)&&sessions.admin?.cookie)h.Cookie=sessions.admin.cookie;if(['seller','buyer'].includes(role)&&sessions[role]?.token)h.Authorization='Bearer '+sessions[role].token;return h;}
export async function probe(item,p,origin,fetcher=fetch,sessions={}){const start=Date.now();const chain=[];let u=new URL(p.url,origin);const target=new URL(origin);if(u.origin!==target.origin)throw Error('External URL denied');
 let res;for(let i=0;i<6;i++){res=await fetcher(u,{method:item.method,headers:headersFor(p.role,u,sessions),redirect:'manual',signal:AbortSignal.timeout(20000)});if(![301,302,303,307,308].includes(res.status))break;const loc=res.headers.get('location');if(!loc)break;const next=new URL(loc,u);chain.push({http:res.status,path:next.pathname});if(next.origin!==target.origin)return {status:'FAIL',http:res.status,chain,detail:'External redirect refused'};if(/(?:^|\/)(login|sign-in|signin)(?:\/|$)/i.test(next.pathname))return {status:'SKIP',http:res.status,chain,detail:'Login redirect; authenticated behavior not verified'};if(item.kind==='api')break;u=next;}
 const body=await res.text();const http=res.status;const ct=res.headers.get('content-type')||'';let parsed=false;try{JSON.parse(body);parsed=true}catch{}
 const row={http,ms:Date.now()-start,chain,finalPath:u.pathname,expected:p.expected};
 if(!p.expected.includes(http)&&[401,403].includes(http))return {...row,status:'SKIP',detail:'Authentication / permission required'};
 if(!p.contract&&item.kind==='api'&&[400,404,422].includes(http))return {...row,status:'SKIP',detail:'Input or record fixture required; HTTP '+http};
 if(!p.expected.includes(http)||p.contains&&!body.includes(p.contains))return {...row,status:'FAIL',detail:http>=500?'Server / database candidate; inspect local server logs':http===400?'Request validation / contract mismatch':http===405?'Method mismatch':http===404?'Missing route or record':'Unexpected HTTP / response contract'};
 if(item.kind==='api'&&!p.contract){return {...row,status:'OBSERVED',detail:parsed?'JSON HTTP response observed; business contract unverified':'HTTP response observed; format and business contract unverified'};}
 if(item.kind==='page'){return {...row,status:ct.includes('text/html')?'OBSERVED':'FAIL',detail:ct.includes('text/html')?'HTML reachable; browser rendering and role unverified':'Expected HTML page'};}
 return {...row,status:'PASS',detail:'Configured HTTP assertion passed; business behavior not necessarily verified'};
}