#!/usr/bin/env node
/**
 * BULK257 — SourceIndia offline frontend -> route CRUD contract audit.
 * READ-ONLY: never fetches, sends writes, or opens a database connection.
 * Use: node scripts/full-crud-audit.mjs --summary=true
 *      node scripts/full-crud-audit.mjs --json=scripts/full-crud-findings.json
 */
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const localRequire=createRequire(import.meta.url);
let ts;
try {ts=localRequire('typescript');}
catch {console.error('ERROR: typescript package missing; run npm install in your project first');process.exit(2);}
const root=resolve(process.argv.find(x=>x.startsWith('--repo='))?.slice(7)||fileURLToPath(new URL('..',import.meta.url)));
const projectApp=join(root,'src','app');
const projectComp=join(root,'src','components');
if (!existsSync(projectApp)||!existsSync(join(root,'package.json'))) {console.error('ERROR: missing Next.js project at '+root);process.exit(2);}
const arg=(name)=>process.argv.find(x=>x.startsWith('--'+name+'='))?.slice(name.length+3);
const JSONPATH=arg('json');
const PRINT=(arg('summary')??'true')!=='false';
function* walk(folder){
 if(!existsSync(folder))return;
 for(const d of readdirSync(folder,{withFileTypes:true})){
  if(d.isSymbolicLink())continue;
  const p=join(folder,d.name);
  if(d.isDirectory())yield* walk(p);
  else if(d.isFile()&&/\.(?:ts|tsx|js|jsx|mjs)$/.test(d.name)) yield p;
 }
}
const syntax=(name)=>name.endsWith('.tsx')||name.endsWith('.jsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS;
const textNode=(node)=> node && (ts.isStringLiteralLike(node)||ts.isNoSubstitutionTemplateLiteral(node))?node.text:null;
const cleaned=(path)=>path.replace(/[?#].*$/,'').replace(/\/$/,'')||'/';
function routePath(p){return '/'+relative(projectApp,dirname(p)).split(sep).filter(x=>!/^\(.*\)$/.test(x)).join('/');}
function expMethods(source){
 const out=new Set();
 // Direct function/const exports and exports on a separate line.
 const ast=ts.createSourceFile('route.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 const exported=(n)=>n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword);
 for(const node of ast.statements){
  if(ts.isFunctionDeclaration(node)&&exported(node)&&node.name&&/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(node.name.text))out.add(node.name.text);
  if(ts.isVariableStatement(node)&&exported(node))for(const d of node.declarationList.declarations){
   if(ts.isIdentifier(d.name)&&/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(d.name.text))out.add(d.name.text);
  }
  if(ts.isExportDeclaration(node)&&node.exportClause&&ts.isNamedExports(node.exportClause))for(const s of node.exportClause.elements){
   if(/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(s.name.text))out.add(s.name.text);
  }
 }
 return [...out].sort();
}
const routes=[];
for(const path of walk(projectApp)){
 if(!/[/\\]route\.(?:ts|tsx|js|mjs)$/.test(path))continue;
 const source=readFileSync(path,'utf8');const route=routePath(path);
 const segments=route.split('/').filter(Boolean);
 const rx=new RegExp('^/'+segments.map(x=>/^\[.*\]$/.test(x)?'[^/]+':x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('/')+'/?$');
 routes.push({route,files:[relative(root,path).replaceAll('\\','/')],methods:expMethods(source),rx,source});
}
routes.sort((a,b)=> (a.route.match(/\[/g)||[]).length-(b.route.match(/\[/g)||[]).length || b.route.length-a.route.length);
const classify=(p)=>p.startsWith('/admin/')?'Admin':p.startsWith('/api/account/')||p.startsWith('/api/local/')?'Account/Public':p.startsWith('/v2/api/')?'V2 API':'Other';
const findings=[];
const calls=[];let dynamicCalls=0;let filesScanned=0;
for(const folder of [projectComp,projectApp,join(root,'src','lib'),join(root,'src','context')])for(const p of walk(folder)){
 // Don't scan server route definitions as frontend call sites.
 if(/[/\\]route\.(?:ts|tsx|js|mjs)$/.test(p))continue;
 // Avoid scanning duplicate nested folders (admin part of app, api another part) - dedupe below.
 const filename=relative(root,p).replaceAll('\\','/');
 if(filename.endsWith('.test.ts')||filename.includes('.test.mjs'))continue;
 const source=readFileSync(p,'utf8');
 const ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,syntax(filename));
 filesScanned++;
 function visit(node){
  if(ts.isCallExpression(node)){
   const callee=node.expression.getText(ast);
   const kind=/(?:^|\.)fetch$/.test(callee)?'fetch':/(?:^|\.)apiFetch$/.test(callee)?'apiFetch':null;
   if(kind&&node.arguments[0]){
    const lit=textNode(node.arguments[0]);let path=lit;
    if(kind==='apiFetch'&&path){path='/v2/api/'+path.replace(/^\/+/, '');}
    if(path&&/^\/(?:admin|api|v2\/api)(?:\/|$)/.test(path)){
     let method='GET',known=true;
     if(node.arguments[1]){
      const init=node.arguments[1];
      if(ts.isObjectLiteralExpression(init)){
       for(const prop of init.properties){
        if(ts.isPropertyAssignment(prop)&&prop.name.getText(ast).replace(/['"]/g,'')==='method'){
         const v=textNode(prop.initializer);
         if(v)method=v.toUpperCase();else known=false;
        }
       }
      }else known=false;
     }
     const loc=ast.getLineAndCharacterOfPosition(node.getStart(ast));
     const call={file:filename,line:loc.line+1,path:cleaned(path),method:known?method:'DYNAMIC',kind};
     calls.push(call);
     if(known){
      const match=routes.find(r=>r.rx.test(call.path));
      if(!match)findings.push({...call,kind:'NO_ROUTE',detail:'No Next.js route file matches literal path'});
      else if(!match.methods.includes(method))findings.push({...call,kind:'METHOD_MISMATCH',detail:`Backend exports ${match.methods.join(',')||'no HTTP methods'}`,route:match.route});
     }else dynamicCalls++;
    }else if(lit===null)dynamicCalls++;
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);
}
// Dedicated user-facing controls: disabled literal Save/Update/Delete are not necessarily API errors,
// but must be reported as unimplemented actions; these are never automatically enabled.
const disabled=[];
const focus=[...walk(join(projectComp,'admin'))].filter(p=>p.endsWith('.tsx')).map(p=>relative(join(projectComp,'admin'),p));
for(const filename of focus){
 const p=join(projectComp,'admin',filename);if(!existsSync(p))continue;
 const source=readFileSync(p,'utf8');
 const ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function visit(node){
  if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){
   const tag=node.tagName.getText(ast);
   if(tag==='button'){
    const disabledProp=node.attributes.properties.find(x=>ts.isJsxAttribute(x)&&x.name.text==='disabled');
    if(disabledProp&&(!disabledProp.initializer||disabledProp.initializer.getText(ast)==='{true}')){
     const loc=ast.getLineAndCharacterOfPosition(node.getStart(ast));
     const around=source.slice(node.getStart(ast),Math.min(source.length,node.getEnd()+130)).replace(/\s+/g,' ').slice(0,170);
     disabled.push({file:'src/components/admin/'+filename,line:loc.line+1,preview:around});
    }
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);
}
const features=[
 {name:'Product',routes:['/admin/product-write','/admin/product-actions','/v2/api/products'],ui:'src/components/admin/AdminProductForm.tsx'},
 {name:'Sub Admin',routes:['/admin/management-write','/v2/api/sub_admin'],ui:'src/components/admin/AdminManagement.tsx'},
 {name:'Buyer',routes:['/admin/buyer-write','/v2/api/buyers'],ui:'src/components/admin/MemberBuyerForm.tsx'},
 {name:'Profile',routes:['/v2/api/signup/update-profile','/v2/api/users/update-profile'],ui:'src/components/account/AccountEdit.tsx'},
 {name:'Password',routes:['/api/account/change-password','/v2/api/signup/change-password'],ui:'src/lib/accountPassword.ts'},
 {name:'SEO',routes:['/v2/api/seo_pages'],ui:'src/components/admin/AdminSeoPages.tsx'},
];
const featureSummary=features.map(f=>({name:f.name,uiPresent:existsSync(join(root,f.ui)),routes:f.routes.map(p=>({path:p,exists:routes.some(r=>r.route===p)})),unwiredControls:disabled.filter(d=>d.file===f.ui).length}));
const summary={routeFiles:routes.length,writeRouteFiles:routes.filter(r=>r.methods.some(m=>['POST','PUT','PATCH','DELETE'].includes(m))).length,sourceFilesScanned:filesScanned,literalApiCalls:calls.length,dynamicApiCalls:dynamicCalls,missingRouteCalls:findings.filter(f=>f.kind==='NO_ROUTE').length,methodMismatches:findings.filter(f=>f.kind==='METHOD_MISMATCH').length,disabledFocusButtons:disabled.length};
const result={summary,features:featureSummary,findings,disabled,notes:['Static literal-call analysis; dynamic URLs and indirection cannot be verified.','Disabled controls are wiring gaps, not necessarily backend errors.','No HTTP requests or database writes were executed.']};
if(JSONPATH){
 const out=resolve(root,JSONPATH);
 if(out===root||!out.startsWith(root+sep)){console.error('ERROR: --json output must be a file inside project');process.exit(2);}
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(result,null,2)+'\n','utf8');
}
if(PRINT){
 console.log(`BULK257 STATIC CRUD: routes=${summary.routeFiles}, write_routes=${summary.writeRouteFiles}, scanned=${summary.sourceFilesScanned}, literal_calls=${summary.literalApiCalls}, dynamic_calls=${summary.dynamicApiCalls}`);
 for(const f of findings){console.log(`${f.kind.padEnd(17)} ${f.file}:${f.line} ${f.method} ${f.path} — ${f.detail}`);}
 for(const d of disabled)console.log(`DISABLED_BUTTON    ${d.file}:${d.line} ${d.preview}`);
 console.log(`BULK257 SUMMARY: missing_route=${summary.missingRouteCalls} method_mismatch=${summary.methodMismatches} disabled_buttons_in_focus=${summary.disabledFocusButtons} (static only, no DB writes)`);
}
