import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
export const methods=['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'];
export function inventory(root, ts){
 const base=path.join(root,'src','app');if(!fs.existsSync(base))throw Error('Missing src/app');
 ts ||= createRequire(path.join(root,'package.json'))('typescript');const pages=[],apis=[];
 function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){if(ent.name.startsWith('.')||ent.name.startsWith('_')||ent.name.startsWith('@'))continue;const f=path.join(dir,ent.name);if(ent.isDirectory()){walk(f);continue;}if(!/^(page|route)\.(tsx?|jsx?)$/.test(ent.name))continue;
 const rel=path.relative(base,f).split(path.sep).join('/'), segments=rel.split('/').slice(0,-1);const url='/'+segments.filter(x=>!/^\([^)]*\)$/.test(x)).join('/');const file='src/app/'+rel;
 if(ent.name.startsWith('page.')){pages.push({key:url,url,file,roles:segments.includes('(protected)')||url==='/admin'||url.startsWith('/admin/')&&url!='/admin/login'?['admin']:segments.includes('(account)')?(/^\/(add_product|my-product|edit_product|seller_enquiry|all-leads-chats)(\/|$)/.test(url)?['seller']:['buyer','seller']):['anonymous']});continue;}
 const ast=ts.createSourceFile(file,fs.readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true);const found=new Set();for(const n of ast.statements){if(ts.isExportDeclaration(n)&&n.exportClause&&ts.isNamedExports(n.exportClause)){for(const a of n.exportClause.elements)if(methods.includes(a.name.text))found.add(a.name.text);}else if(n.modifiers?.some(x=>x.kind===ts.SyntaxKind.ExportKeyword)){if(ts.isFunctionDeclaration(n)&&n.name&&methods.includes(n.name.text))found.add(n.name.text);if(ts.isVariableStatement(n))for(const d of n.declarationList.declarations)if(ts.isIdentifier(d.name)&&methods.includes(d.name.text))found.add(d.name.text);}}
 if(!found.size)apis.push({key:'UNRESOLVED '+url,url,file,method:'UNRESOLVED'});for(const method of found)apis.push({key:method+' '+url,url,file,method});
 }}walk(base);return {pages:pages.sort((a,b)=>a.key.localeCompare(b.key)),apis:apis.sort((a,b)=>a.key.localeCompare(b.key))};
}
export function finalize(items,results,cleanup){const rows=items.map(x=>({...x,...(results.get(x.key)||{status:'BLOCKED',detail:'No verified contract or fixture implemented'})}));const counts=Object.fromEntries(['PASS','FAIL','BLOCKED'].map(k=>[k,rows.filter(x=>x.status===k).length]));return {total:rows.length,counts,complete:rows.length>0&&counts.PASS===rows.length&&cleanup===true,cleanup,rows};}
